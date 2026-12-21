/**
 * Fees before work, jobs that run over several days, and paying big jobs in parts.
 * Every rule comes from ../../src/domain (fees, longJob, payPlan) — the same code the app runs.
 *
 * Money moves only through the signed PSP webhook (handleChargeSuccess in ./jobs), and each
 * part release is written once to the ledger (unique job, type and part number).
 */
import type { PoolClient } from 'pg';
import { category } from '../../../src/data/categories';
import { freeWorkersFor, workerFreeFor } from '../../../src/domain/availability';
import * as Esc from '../../../src/domain/escrow';
import { bookingFeeOf, chatOpen, DEFAULT_FEE_CAPS, ENGAGE_HOURS, FEE_LABEL, FEE_LINE, type FeeCloseBy, feeOnClose, feeReleasable, requestExpired, ruleError, STALE_DAYS } from '../../../src/domain/fees';
import { canPostUpdate, dayOf, firstDay, jobDays, validDays, windowForDays } from '../../../src/domain/longJob';
import { moderateMessage } from '../../../src/domain/moderation';
import { canAskNextPart, canPayNextPart, heldPart, nextDuePart, PART_BLOCK_DAYS, partFollowUp } from '../../../src/domain/payPlan';
import { isTrusted } from '../../../src/domain/trust';
import type { Artisan, CapturedMedia, DayUpdate, FeeRule, FeeType, Job, JobFee, PlatformConfig, RequestKind, TradeFees } from '../../../src/domain/types';
import type { Session } from '../auth';
import type { Deps } from '../context';
import { badRequest, forbidden, notFound, ruleViolation } from '../errors';
import { newId } from '../ids';
import { audit, capacityJobs, getArtisan, getJob, insertMessage, notify, saveJob, saveUser, systemMessage } from '../repo';
import { commissionRate, previewLine, recordLine } from './money';

const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;
const iso = (deps: Deps) => new Date(deps.now()).toISOString();
export type Refund = { chargeRef: string; amount: number; targetId: string; reason: string };

function addTimeline(deps: Deps, j: Job, label: string, by: Job['timeline'][number]['by']) {
  j.timeline = [...j.timeline, { at: iso(deps), label, by }];
}

function partyOf(job: Job, s: Session): 'customer' | 'artisan' {
  if (s.userId === job.customerId) return 'customer';
  if (s.userId === job.artisanId) return 'artisan';
  throw forbidden('You are not part of this job.');
}

// ---------------------------------------------------------------------------
// Sleek's limits (admin-controlled, versioned)
// ---------------------------------------------------------------------------
export interface BigJobConfig {
  feeCaps: Record<FeeType, number>;
}

export async function bigJobConfig(deps: Deps, c?: PoolClient): Promise<BigJobConfig> {
  const rows = await deps.db.query<{ key: string; value: unknown }>("SELECT key, value FROM config_settings WHERE key = 'fee_caps'", [], c);
  const v = (k: string) => rows.find((r) => r.key === k)?.value as Record<string, number> | undefined;
  return { feeCaps: { ...DEFAULT_FEE_CAPS, ...v('fee_caps') } };
}

export async function setBigJobConfig(deps: Deps, s: Session, patch: { feeCaps?: Partial<Record<FeeType, number>> }, reason: string) {
  if (s.role !== 'admin') throw forbidden();
  if (!reason.trim()) throw badRequest('Give a reason for the change.');
  if (patch.feeCaps && Object.values(patch.feeCaps).some((n) => !(Number.isSafeInteger(n) && n! >= 500))) throw badRequest('Each fee limit must be at least ₦500.');
  return deps.db.tx(async (c) => {
    const cur = await bigJobConfig(deps, c);
    const next = { fee_caps: patch.feeCaps ? { ...cur.feeCaps, ...patch.feeCaps } : undefined };
    for (const [key, value] of Object.entries(next)) {
      if (!value) continue;
      const [row] = await deps.db.query<{ version: number }>(
        `INSERT INTO config_settings (key, value, version, updated_by, updated_at) VALUES ($1, $2, 1, $3, now())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, version = config_settings.version + 1, updated_by = EXCLUDED.updated_by, updated_at = now()
         RETURNING version`,
        [key, JSON.stringify(value), s.userId],
        c,
      );
      await deps.db.query('INSERT INTO config_history (key, value, version, updated_by, reason) VALUES ($1, $2, $3, $4, $5)', [key, JSON.stringify(value), row.version, s.userId, reason.trim()], c);
      await audit(deps, s.userId, 'config.set', key, { value, reason: reason.trim(), version: row.version }, c);
    }
    return bigJobConfig(deps, c);
  });
}

// ---------------------------------------------------------------------------
// Fees before work: set by the artisan per trade and kind of request
// ---------------------------------------------------------------------------
export async function setFees(deps: Deps, s: Session, categoryId: string, fees: TradeFees) {
  if (s.role !== 'artisan') throw forbidden('Artisan accounts only.');
  return deps.db.tx(async (c) => {
    const a = await getArtisan(deps, s.userId, c, true);
    const trades = new Set([...a.skills, ...a.workers.flatMap((w) => w.skills)].filter((k) => k.status === 'approved').map((k) => k.categoryId));
    if (!trades.has(categoryId)) throw ruleViolation('Set fees for a trade you’re verified in.', 'not_verified');
    if (fees.booking > 0 && (fees.booking < 500 || fees.booking > (await bigJobConfig(deps, c)).feeCaps.booking)) throw ruleViolation('Booking fee: at least ₦500, within Sleek’s limit, or ₦0.');
    const { feeCaps } = await bigJobConfig(deps, c);
    let byKind: TradeFees['byKind'];
    if (fees.byKind) {
      byKind = {};
      for (const [k, r] of Object.entries(fees.byKind) as [RequestKind, FeeRule][]) {
        if (!r) continue;
        const err = ruleError(r, feeCaps);
        if (err) throw ruleViolation(err, 'fee_limit');
        byKind[k] = r.type === 'none' ? { type: 'none', amount: 0 } : { type: r.type, amount: Math.round(r.amount), credit: !!r.credit };
      }
    }
    a.fees = { ...a.fees, [categoryId]: { booking: byKind ? 0 : Math.round(fees.booking), inspection: fees.inspection ? Math.round(fees.inspection) : undefined, consultancy: fees.consultancy ? Math.round(fees.consultancy) : undefined, byKind } };
    await saveUser(deps, a, c);
    return a.fees[categoryId];
  });
}

/** Chat and price offers wait until the artisan has accepted and any fee before work is paid. */
export function assertChatOpen(job: Job) {
  if (bookingFeeOf(job) && !chatOpen(job)) {
    throw ruleViolation(job.acceptedAt ? `The chat opens once the ${FEE_LABEL[bookingFeeOf(job)!.type].toLowerCase()} is paid.` : 'The chat opens once the artisan accepts the request.', 'chat_locked');
  }
}

export async function acceptRequest(deps: Deps, s: Session, jobId: string) {
  return deps.db.tx(async (c) => {
    const job = await getJob(deps, jobId, c, true);
    if (partyOf(job, s) !== 'artisan') throw forbidden('Only the artisan can accept.');
    if (job.status !== 'requested' || job.acceptedAt) throw ruleViolation('This request is already answered.');
    const a = await getArtisan(deps, job.artisanId, c);
    job.acceptedAt = iso(deps);
    addTimeline(deps, job, `${a.businessName ?? a.name} accepted the request`, 'artisan');
    await saveJob(deps, job, c);
    const b = bookingFeeOf(job);
    const who = a.businessName ?? a.name.split(' ')[0];
    await systemMessage(deps, jobId, b ? `${who} accepted. Pay the ${naira(b.amount)} ${FEE_LABEL[b.type].toLowerCase()} to open the chat.${b.credit ? ' It comes off the job price if you go ahead.' : ''}` : `${who} accepted. The chat is open.`, c);
    await notify(deps, job.customerId, 'Request accepted', b ? `Pay the ${naira(b.amount)} ${FEE_LABEL[b.type].toLowerCase()} to start chatting about “${job.title}”.` : `Your artisan accepted “${job.title}”.`, b ? `/fee/${jobId}?feeId=${b.id}` : `/chat/${jobId}`, c);
    return job;
  });
}

export async function initFeePayment(deps: Deps, s: Session, jobId: string, feeId: string) {
  const job = await getJob(deps, jobId);
  if (partyOf(job, s) !== 'customer') throw forbidden('Only the customer can pay this fee.');
  const f = job.fees?.find((x) => x.id === feeId);
  if (!f || f.status !== 'unpaid') throw ruleViolation('There’s nothing to pay for this fee.', 'nothing_to_pay');
  if ((f.type === 'booking' || f.upfront) && !job.acceptedAt) throw ruleViolation(`You pay the ${FEE_LABEL[f.type].toLowerCase()} once the artisan accepts.`, 'not_accepted');
  if (['cancelled', 'declined', 'completed', 'resolved'].includes(job.status)) throw ruleViolation('This job is closed.');
  const reference = newId('fee');
  await deps.db.query("INSERT INTO payments (reference, kind, target_id, user_id, amount, status, data) VALUES ($1, 'fee', $2, $3, $4, 'pending', $5)", [reference, jobId, s.userId, f.amount, JSON.stringify({ feeId })]);
  const checkout = await deps.payments.initializeCharge({ reference, amount: f.amount, email: `${s.userId}@${deps.cfg.customerEmailDomain}`, callbackUrl: deps.cfg.paystackCallbackUrl, metadata: { jobId, kind: 'fee', feeId } });
  return { reference, amount: f.amount, authorizationUrl: checkout.authorizationUrl, accessCode: checkout.accessCode };
}

/** Webhook: a fee payment succeeded. Returns refunds to run after the transaction (job closed meanwhile). */
export async function onFeePaid(deps: Deps, c: PoolClient, reference: string, jobId: string, feeId: string, refunds: Refund[]): Promise<string> {
  const job = await getJob(deps, jobId, c, true);
  const f = job.fees?.find((x) => x.id === feeId);
  if (!f || f.status !== 'unpaid' || ['cancelled', 'declined', 'completed', 'resolved'].includes(job.status)) {
    await deps.db.query("UPDATE payments SET status = 'refund_due', updated_at = now() WHERE reference = $1", [reference], c);
    if (f) refunds.push({ chargeRef: reference, amount: f.amount, targetId: jobId, reason: 'Fee no longer due' });
    return 'fee_refunded';
  }
  await deps.db.query("UPDATE payments SET status = 'success', updated_at = now() WHERE reference = $1", [reference], c);
  job.fees = job.fees!.map((x) => (x.id === feeId ? { ...x, status: 'held', paidAt: iso(deps), reference } : x));
  addTimeline(deps, job, `${FEE_LABEL[f.type]} of ${naira(f.amount)} paid into Sleek Protect Pay`, 'customer');
  await saveJob(deps, job, c);
  const opens = f.type === 'booking' || f.upfront ? ' The chat is open.' : '';
  await systemMessage(deps, jobId, f.type === 'booking' ? `Booking fee paid: ${naira(f.amount)} is protected in Sleek Protect Pay.${opens}` : `${FEE_LABEL[f.type]} paid: ${naira(f.amount)} is protected in Sleek Protect Pay until the ${f.type === 'inspection' ? 'inspection' : 'consultation'} is done.${opens}`, c);
  await notify(deps, job.artisanId, `${FEE_LABEL[f.type]} paid`, `${naira(f.amount)} for “${job.title}” is protected.${opens}`, `/chat/${jobId}`, c);
  await audit(deps, job.customerId, 'fee.paid', jobId, { reference, feeId, amount: f.amount }, c);
  return 'fee_paid';
}

/** Release a held fee to the artisan (minus Sleek's commission). Mutates and saves the job. */
/** `hold`: the fee goes to the artisan but stays protected (no-show appeal window): no ledger or revenue line yet. */
export async function releaseFeeInTx(deps: Deps, c: PoolClient, job: Job, feeId: string, why: string, hold = false) {
  const f = job.fees?.find((x) => x.id === feeId);
  if (!f || f.status !== 'held') return;
  const split = hold ? await previewLine(deps, c, FEE_LINE[f.type], f.amount) : await recordLine(deps, c, { sourceType: 'job', sourceId: job.id, lineType: FEE_LINE[f.type], grossNaira: f.amount, payeeId: job.artisanId });
  const toArtisan = split ? split.artisanShare / 100 : f.amount;
  const commission = split ? split.sleekCommission / 100 : 0;
  job.fees = job.fees!.map((x) => (x.id === feeId ? { ...x, status: 'released', releasedAt: iso(deps), toArtisan, commission } : x));
  addTimeline(deps, job, `${FEE_LABEL[f.type]} ${hold ? 'kept for the artisan' : 'released to the artisan'} (${why})`, 'system');
  await saveJob(deps, job, c);
  if (hold) return;
  await deps.db.query("INSERT INTO ledger (id, artisan_id, job_id, type, amount, note) VALUES ($1, $2, $3, 'fee_release', $4, $5) ON CONFLICT DO NOTHING", [newId('led'), job.artisanId, job.id, toArtisan, `${FEE_LABEL[f.type]}: ${job.title}`], c);
  await notify(deps, job.artisanId, `${FEE_LABEL[f.type]} released`, `${naira(toArtisan)} for “${job.title}” is in your earnings.`, '/earnings', c);
}

/** The artisan's first reply after the fee was paid stops the 6-hour refund clock (the fee stays protected). */
export async function engagedInTx(deps: Deps, c: PoolClient, job: Job) {
  const b = bookingFeeOf(job);
  if (!b || b.status !== 'held' || b.engagedAt) return;
  job.fees = job.fees!.map((x) => (x.id === b.id ? { ...x, engagedAt: iso(deps) } : x));
  await saveJob(deps, job, c);
}

/** Price agreed: a paid booking fee or upfront inspection / consultation has done its job. */
export async function priceAgreedInTx(deps: Deps, c: PoolClient, job: Job) {
  const b = bookingFeeOf(job);
  if (b && feeReleasable(b, 'price_agreed')) await releaseFeeInTx(deps, c, job, b.id, 'price agreed');
}

export async function markFeeDone(deps: Deps, s: Session, jobId: string, feeId: string) {
  return deps.db.tx(async (c) => {
    const job = await getJob(deps, jobId, c, true);
    if (partyOf(job, s) !== 'artisan') throw forbidden('Only the artisan can do this.');
    const f = job.fees?.find((x) => x.id === feeId);
    if (!f || f.type === 'booking' || f.status !== 'held') throw ruleViolation('There’s no paid fee waiting for this.');
    if (f.type === 'inspection') job.inspectedAt = iso(deps);
    await releaseFeeInTx(deps, c, job, feeId, `${f.type === 'inspection' ? 'inspection' : 'consultation'} done`);
    await systemMessage(deps, jobId, f.type === 'inspection' ? 'The artisan has inspected the problem. Next: agree the price for the work.' : 'The consultation is done. Next: agree the price for the work.', c);
    await notify(deps, job.customerId, f.type === 'inspection' ? 'Inspection done' : 'Consultation done', `Agree the price for “${job.title}” next.`, `/chat/${jobId}`, c);
    return job;
  });
}

/**
 * A job closes before work with fees still protected (released fees are the artisan's).
 * Artisan declines, cancels or never replies: all back. Customer no longer needs it: half back, half to the artisan.
 * Mutates the job (caller saves) and returns the refunds to run after the transaction.
 */
export async function closeFeesInTx(deps: Deps, c: PoolClient, job: Job, why: string, by: FeeCloseBy): Promise<Refund[]> {
  const out: Refund[] = [];
  const at = iso(deps);
  const fees: JobFee[] = [];
  for (const f of job.fees ?? []) {
    if (f.status === 'unpaid' || f.status === 'negotiating') continue;
    if (f.status !== 'held') {
      fees.push(f);
      continue;
    }
    const { refund, kept } = feeOnClose(f, by);
    if (refund > 0 && f.reference) out.push({ chargeRef: f.reference, amount: refund, targetId: job.id, reason: why });
    let money: Partial<JobFee> = {};
    if (kept > 0) {
      const split = await recordLine(deps, c, { sourceType: 'job', sourceId: `${job.id}:${f.id}:kept`, lineType: FEE_LINE[f.type], grossNaira: kept, payeeId: job.artisanId });
      const toArtisan = split ? split.artisanShare / 100 : kept;
      money = { keptByArtisan: kept, toArtisan, commission: split ? split.sleekCommission / 100 : 0 };
      await deps.db.query("INSERT INTO ledger (id, artisan_id, job_id, type, amount, note) VALUES ($1, $2, $3, 'fee_release', $4, $5) ON CONFLICT DO NOTHING", [newId('led'), job.artisanId, job.id, toArtisan, `Half of the ${FEE_LABEL[f.type].toLowerCase()} (customer cancelled): ${job.title}`], c);
      await notify(deps, job.artisanId, `Half of your ${FEE_LABEL[f.type].toLowerCase()} is yours`, `The customer cancelled “${job.title}”. ${naira(toArtisan)} is in your earnings for the time you set aside.`, '/earnings', c);
    }
    fees.push({ ...f, status: 'refunded', refundedAt: at, refundedAmount: refund, ...money });
  }
  job.fees = fees;
  return out;
}

/** Scheduler: a paid fee with no reply in 3 hours (all back) or no price agreed in 7 days (half back) closes the request. */
export async function expireUnansweredFees(deps: Deps): Promise<{ ids: string[]; refunds: Refund[] }> {
  const rows = await deps.db.query<{ id: string }>("SELECT id FROM jobs WHERE status = 'requested' AND data ? 'fees'");
  const ids: string[] = [];
  const refunds: Refund[] = [];
  for (const { id } of rows) {
    await deps.db.tx(async (c) => {
      const job = await getJob(deps, id, c, true);
      const why = requestExpired(job, deps.now());
      if (why !== 'no_reply' && why !== 'stale') return;
      refunds.push(...(await closeFeesInTx(deps, c, job, why === 'no_reply' ? `No reply within ${ENGAGE_HOURS} hours` : `No price agreed within ${STALE_DAYS} days`, why)));
      job.status = 'cancelled';
      addTimeline(deps, job, why === 'no_reply' ? `Closed: the artisan didn’t reply within ${ENGAGE_HOURS} hours` : `Closed: no price agreed within ${STALE_DAYS} days`, 'system');
      await saveJob(deps, job, c);
      await systemMessage(deps, id, why === 'no_reply' ? `The artisan didn’t reply within ${ENGAGE_HOURS} hours. Your fee is being refunded in full.` : `No price was agreed within ${STALE_DAYS} days, so the request has closed. Half of your fee comes back; half goes to the artisan for the time they set aside.`, c);
      await notify(deps, job.customerId, 'Request closed', why === 'no_reply' ? `No reply on “${job.title}”, so your fee is on its way back in full. Try another pro.` : `“${job.title}” closed with no price agreed. Half of your fee is on its way back.`, `/job/${id}`, c);
      ids.push(id);
    });
  }
  return { ids, refunds };
}

// ---------------------------------------------------------------------------
// Jobs over several days
// ---------------------------------------------------------------------------
export async function setJobDays(deps: Deps, s: Session, jobId: string, days: number) {
  const bad = validDays(days);
  if (bad) throw badRequest(bad);
  return deps.db.tx(async (c) => {
    const job0 = await getJob(deps, jobId, c);
    if (partyOf(job0, s) !== 'artisan') throw forbidden('Only the artisan can set the working days.');
    const artisan = await getArtisan(deps, job0.artisanId, c, true); // lock: same order as booking and funding
    const job = await getJob(deps, jobId, c, true);
    if (job.status !== 'requested' && job.status !== 'price_agreed') throw ruleViolation('Set the days before the customer pays.', 'too_late');
    const win = windowForDays(firstDay(job.window, jobDays(job)), days);
    const others = (await capacityJobs(deps, [artisan.id], c)).filter((j) => j.id !== jobId);
    const free = artisan.accountType !== 'individual' && artisan.workers.length ? freeWorkersFor(others, artisan, job.categoryId, win, days).length > 0 : workerFreeFor(others, artisan, artisan.id, win, days);
    if (!free) throw ruleViolation(`You have another booking within those ${days} days. Move the start or take fewer days.`, 'not_bookable');
    job.days = days > 1 ? days : undefined;
    job.window = win;
    if (job.pricePool.locked) job.size = Esc.classifyJobSize(job.pricePool.locked.amount, win.start, win.end, category(job.categoryId).defaultSize);
    addTimeline(deps, job, days > 1 ? `Artisan set the job to ${days} working days` : 'Artisan set the job to one day', 'artisan');
    await saveJob(deps, job, c);
    await systemMessage(deps, jobId, days > 1 ? `This job takes ${days} working days. They’re blocked on the artisan’s calendar, and you’ll get an update each day.` : 'This job is done in one day.', c);
    return job;
  });
}

export async function postDayUpdate(deps: Deps, s: Session, jobId: string, note: string, mediaId: string | undefined, claim: (c: PoolClient, userId: string, ids: string[]) => Promise<CapturedMedia[]>) {
  const m = moderateMessage(note);
  if (!m.allowed) throw ruleViolation(m.warning!, 'message_blocked');
  if (note.trim().length < 3) throw badRequest('Say what you did today.');
  return deps.db.tx(async (c) => {
    const job = await getJob(deps, jobId, c, true);
    if (partyOf(job, s) !== 'artisan') throw forbidden('Only the artisan can post updates.');
    const can = canPostUpdate(job, deps.now());
    if (!can.ok) throw ruleViolation(can.reason!, 'cannot_update');
    const [photo] = mediaId ? await claim(c, s.userId, [mediaId]) : [];
    const d = dayOf(job, deps.now());
    const u: DayUpdate = { id: newId('day'), day: d, at: iso(deps), note: note.trim(), photo };
    job.dayUpdates = [...(job.dayUpdates ?? []), u];
    addTimeline(deps, job, `Day ${d} update posted`, 'artisan');
    await saveJob(deps, job, c);
    const text = `Day ${d} of ${jobDays(job)}: ${u.note}`;
    await insertMessage(deps, photo ? { jobId, from: 'artisan', kind: 'media', text, media: photo } : { jobId, from: 'artisan', kind: 'text', text }, c);
    await notify(deps, job.customerId, `Day ${d} update`, u.note.slice(0, 80), `/job/${jobId}`, c);
    return u;
  });
}

// ---------------------------------------------------------------------------
// Paying in parts
// ---------------------------------------------------------------------------
export async function askNextPart(deps: Deps, s: Session, jobId: string, note?: string) {
  if (note) {
    const m = moderateMessage(note);
    if (!m.allowed) throw ruleViolation(m.warning!, 'message_blocked');
  }
  return deps.db.tx(async (c) => {
    const job = await getJob(deps, jobId, c, true);
    if (partyOf(job, s) !== 'artisan') throw forbidden('Only the artisan can ask for the next part.');
    if (!canAskNextPart(job)) throw ruleViolation('Finish this stage of the work first.', 'cannot_ask_part');
    const h = heldPart(job)!;
    const next = nextDuePart(job)!;
    const count = job.payPlan!.parts.length;
    job.payPlan = { ...job.payPlan!, parts: job.payPlan!.parts.map((p) => (p.id === h.id ? { ...p, askedAt: iso(deps), askNote: note?.trim() || undefined } : p)) };
    addTimeline(deps, job, `Stage ${h.n} done. Artisan asked for part ${next.n}`, 'artisan');
    await saveJob(deps, job, c);
    await systemMessage(deps, jobId, `Stage ${h.n} of ${count} is done. Check the work, then pay part ${next.n} (${naira(next.amount)}) to keep going. Work pauses until it’s paid.`, c);
    await notify(deps, job.customerId, `Stage ${h.n} done`, `Approve it and pay part ${next.n} (${naira(next.amount)}) to keep “${job.title}” going.`, `/job/${jobId}`, c);
    return job;
  });
}

export async function initNextPart(deps: Deps, s: Session, jobId: string) {
  const job = await getJob(deps, jobId);
  if (partyOf(job, s) !== 'customer') throw forbidden('Only the customer can pay.');
  if (!canPayNextPart(job)) throw ruleViolation('There’s no part to pay right now.', 'nothing_to_pay');
  const next = nextDuePart(job)!;
  const reference = newId('prt');
  await deps.db.query("INSERT INTO payments (reference, kind, target_id, user_id, amount, status, data) VALUES ($1, 'part', $2, $3, $4, 'pending', $5)", [reference, jobId, s.userId, next.amount, JSON.stringify({ partId: next.id })]);
  const checkout = await deps.payments.initializeCharge({ reference, amount: next.amount, email: `${s.userId}@${deps.cfg.customerEmailDomain}`, callbackUrl: deps.cfg.paystackCallbackUrl, metadata: { jobId, kind: 'part', partId: next.id } });
  return { reference, amount: next.amount, part: next.n, authorizationUrl: checkout.authorizationUrl, accessCode: checkout.accessCode };
}

/** Webhook: the next part is paid. The finished stage's part is released, the new part is protected. */
export async function onPartPaid(deps: Deps, c: PoolClient, reference: string, jobId: string, partId: string, refunds: Refund[]): Promise<string> {
  const job0 = await getJob(deps, jobId, c);
  const artisan = await getArtisan(deps, job0.artisanId, c, true);
  const job = await getJob(deps, jobId, c, true);
  const next = nextDuePart(job);
  if (!canPayNextPart(job) || next?.id !== partId) {
    await deps.db.query("UPDATE payments SET status = 'refund_due', updated_at = now() WHERE reference = $1", [reference], c);
    const amount = job.payPlan?.parts.find((p) => p.id === partId)?.amount ?? 0;
    refunds.push({ chargeRef: reference, amount, targetId: jobId, reason: 'Part no longer due' });
    await notify(deps, job.customerId, 'Payment refunded', `That part of “${job.title}” wasn’t due any more, so ${naira(amount)} is being refunded.`, `/job/${jobId}`, c);
    return 'part_refunded';
  }
  await deps.db.query("UPDATE payments SET status = 'success', updated_at = now() WHERE reference = $1", [reference], c);
  const h = heldPart(job)!;
  const count = job.payPlan!.parts.length;
  const rate = await commissionRate(deps, c);
  const { commission, payout } = Esc.commissionFor(h.amount, isTrusted(artisan as Artisan, deps.now()), rate);
  const at = iso(deps);
  job.payPlan = {
    ...job.payPlan!,
    parts: job.payPlan!.parts.map((p) => (p.id === h.id ? { ...p, status: 'released' as const, releasedAt: at, toArtisan: payout, commission } : p.id === next.id ? { ...p, status: 'held' as const, paidAt: at, reference } : p)),
  };
  job.escrow = { ...job.escrow, state: 'held', amount: next.amount, paymentRef: reference, fundedAt: at };
  addTimeline(deps, job, `Stage ${h.n} approved: part ${h.n} released to the artisan`, 'customer');
  addTimeline(deps, job, `Part ${next.n} of ${count} (${naira(next.amount)}) paid into Sleek Protect Pay`, 'customer');
  await saveJob(deps, job, c);
  await deps.db.query("INSERT INTO ledger (id, artisan_id, job_id, type, amount, note, part_no) VALUES ($1, $2, $3, 'part_release', $4, $5, $6)", [newId('led'), artisan.id, job.id, payout, `Part ${h.n} of ${count}: ${job.title}`, h.n], c);
  await recordLine(deps, c, { sourceType: 'job', sourceId: `${job.id}:p${h.n}`, lineType: 'milestone', grossNaira: h.amount, payeeId: artisan.id });
  await systemMessage(deps, jobId, `Stage ${h.n} approved and part ${h.n} released to the artisan. Part ${next.n} of ${count} (${naira(next.amount)}) is protected in Sleek Protect Pay. Work can continue.`, c);
  await notify(deps, artisan.id, `Part ${h.n} released`, `${naira(payout)} for “${job.title}” is in your earnings. Part ${next.n} is protected: carry on.`, '/earnings', c);
  await audit(deps, job.customerId, 'part.paid', jobId, { reference, part: next.n, released: h.n }, c);
  return 'part_paid';
}

/**
 * Scheduler: the next part is unpaid after a finished stage. Reminders on day 1 and 3 (from day 3 new bookings
 * wait), then Sleek follows up on day 7. The finished stage's money stays protected; the artisan doesn't start
 * the next stage until its part is in Sleek Protect Pay.
 */
export async function remindUnpaidParts(deps: Deps): Promise<string[]> {
  const rows = await deps.db.query<{ id: string }>("SELECT id FROM jobs WHERE status = 'in_progress' AND data ? 'payPlan'");
  const done: string[] = [];
  for (const { id } of rows) {
    await deps.db.tx(async (c) => {
      const job = await getJob(deps, id, c, true);
      const f = partFollowUp(job, deps.now());
      if (!f) return;
      const h = heldPart(job)!;
      const next = nextDuePart(job)!;
      job.payPlan = { ...job.payPlan!, parts: job.payPlan!.parts.map((p) => (p.id === h.id ? { ...p, reminders: f.n } : p)) };
      if (f.step === 'remind') {
        await notify(deps, job.customerId, `Part ${next.n} is waiting`, `Stage ${h.n} of “${job.title}” is done. Check it and pay part ${next.n} (${naira(next.amount)}) so the work can carry on.${f.days >= PART_BLOCK_DAYS ? ' New bookings wait until it’s paid.' : ''}`, `/job/${id}`, c);
      } else {
        addTimeline(deps, job, `Sleek following up: part ${next.n} unpaid for ${f.days} days`, 'system');
        await systemMessage(deps, id, `Part ${next.n} has been unpaid for ${f.days} days. Sleek is following up with you both. ${naira(h.amount)} for stage ${h.n} stays protected until this is sorted.`, c);
        await notify(deps, job.customerId, 'Sleek is following up', `Part ${next.n} of “${job.title}” is still unpaid. Pay it, or open a dispute if something is wrong with the work.`, `/job/${id}`, c);
        await notify(deps, job.artisanId, 'Sleek is following up', `The customer hasn’t paid part ${next.n} of “${job.title}”. Don’t start the next stage until it’s protected. Stage ${h.n}’s money is safe.`, `/job/${id}`, c);
        await audit(deps, null, 'part.followup', id, { part: next.n, days: f.days }, c);
      }
      await saveJob(deps, job, c);
      done.push(id);
    });
  }
  return done;
}

/** Mark the part currently protected as released, refunded or split (final approval, cancellation, dispute). */
export function settleHeldPart(job: Job, status: 'released' | 'refunded', at: string, money?: { toArtisan?: number; commission?: number }) {
  if (!job.payPlan) return;
  job.payPlan = { ...job.payPlan, parts: job.payPlan.parts.map((p) => (p.status === 'held' ? { ...p, status, releasedAt: status === 'released' ? at : p.releasedAt, ...(money ?? {}) } : p)) };
}

export function findFee(job: Job, feeId: string): JobFee {
  const f = job.fees?.find((x) => x.id === feeId);
  if (!f) throw notFound('Fee not found');
  return f;
}
