/**
 * Arrival check on the server: the door code, the check-in at the address, the selfie matched to the
 * verified ID, who meets the artisan, support alerts, customer no-shows and their appeals.
 * Mirrors the app's rules in src/domain/arrival.ts. The door code never leaves the server towards the
 * artisan: jobView strips it, and it is never put in chat messages or notifications.
 */
import { randomInt } from 'node:crypto';
import type { PoolClient } from 'pg';
import * as A from '../../../src/domain/arrival';
import { moderateMessage } from '../../../src/domain/moderation';
import { validPosition } from '../../../src/domain/tracking';
import type { Artisan, ArrivalCheck, Job, MeetBy, SafetyAlert } from '../../../src/domain/types';
import type { Session } from '../auth';
import type { Deps } from '../context';
import { badRequest, forbidden, notFound, ruleViolation, tooMany } from '../errors';
import { newId } from '../ids';
import { adminIds, audit, getArtisan, getJob, notify, saveJob, systemMessage } from '../repo';
import * as Big from './bigJobs';
import { claimMedia, issueRefund, jobView } from './jobs';
import { FEE_LINE } from '../../../src/domain/fees';
import { previewLine, recordLine } from './money';

type Effect = () => Promise<void>;
const iso = (deps: Deps) => new Date(deps.now()).toISOString();
const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;
const rand = () => randomInt(0, 10_000) / 10_000;
const RESEND_GAP_MS = 60_000;

function tl(deps: Deps, j: Job, label: string, by: Job['timeline'][number]['by']) {
  j.timeline = [...j.timeline, { at: iso(deps), label, by }];
}

function must(job: Job, s: Session, as: 'customer' | 'artisan') {
  if ((as === 'customer' ? job.customerId : job.artisanId) !== s.userId) throw forbidden(`Only the ${as} can do this.`);
}

async function inTx<T>(deps: Deps, fn: (c: PoolClient, effects: Effect[]) => Promise<T>): Promise<T> {
  const effects: Effect[] = [];
  const out = await deps.db.tx((c) => fn(c, effects));
  for (const e of effects) await e();
  return out;
}

/** Every funded job has a door code. Generated with a secure random source, never a weak pattern. */
export function ensureArrival(job: Job, meet: MeetBy = 'me'): ArrivalCheck {
  if (!job.arrival) job.arrival = A.newArrival(meet, undefined, rand);
  return job.arrival;
}

/** The first name the customer sees: the assigned worker on team jobs. */
function whoComes(artisan: Artisan, job: Job) {
  const w = job.workerId ? artisan.workers.find((x) => x.id === job.workerId) : undefined;
  return (w?.name ?? artisan.businessName ?? artisan.name).split(' ')[0];
}

/** Text the door code to the person meeting the artisan ("someone else"). Runs after the transaction commits. */
function queueCodeSms(deps: Deps, job: Job, who: string, effects: Effect[]) {
  const a = job.arrival;
  if (!a || a.meet !== 'someone' || !a.contact) return;
  const { phone, name } = a.contact;
  const text = `Sleek: ${who} is coming for “${job.title}”. Your door code is ${a.code}. Give it to ${who} at the door only after their face matches the Sleek photo. Never read it out on the phone.`;
  effects.push(() => deps.sms.send(phone, text));
  a.codeSentAt = iso(deps);
  tl(deps, job, `Door code sent by SMS to ${name} (${A.maskPhone(phone)})`, 'system');
}

/** Called when the job is funded (in the payment transaction). */
export async function onFunded(deps: Deps, c: PoolClient, job: Job, artisan: Artisan, effects: Effect[]) {
  const a = ensureArrival(job);
  if (a.meet === 'someone' && !a.codeSentAt) queueCodeSms(deps, job, whoComes(artisan, job), effects);
  await notify(deps, job.customerId, 'Your door code is ready', a.meet === 'remote' ? 'Nobody needs to be home: you’ll let the artisan start from your phone once Sleek checks their face.' : 'It’s on the job page. Give it to the artisan only once their face matches the photo in the app.', `/job/${job.id}`, c);
}

// ---------------------------------------------------------------------------
// Customer: who meets the artisan
// ---------------------------------------------------------------------------
export async function setMeetPlan(deps: Deps, s: Session, jobId: string, meet: MeetBy, contact?: { name: string; phone: string; familyMemberId?: string }) {
  return inTx(deps, async (c, effects) => {
    const job = await getJob(deps, jobId, c, true);
    must(job, s, 'customer');
    if (!['requested', 'price_agreed', 'funded'].includes(job.status) || job.arrival?.arrivedAt) throw ruleViolation('The artisan has already arrived. Call Sleek support from the job page to change this.', 'arrival_started');
    if (meet === 'someone') {
      const bad = A.validContact(contact);
      if (bad) throw badRequest(bad);
    }
    const prev = job.arrival;
    const digits = (p?: string) => (p ?? '').replace(/\D/g, '');
    const sameContact = meet === 'someone' && prev?.meet === 'someone' && digits(prev.contact?.phone) === digits(contact!.phone);
    const a = ensureArrival(job, meet);
    a.meet = meet;
    a.contact = meet === 'someone' ? { name: contact!.name.trim(), phone: contact!.phone.trim(), familyMemberId: contact!.familyMemberId } : undefined;
    if (!sameContact) a.codeSentAt = undefined;
    const changed = prev?.meet !== meet || (meet === 'someone' && !sameContact);
    if (changed) tl(deps, job, meet === 'me' ? 'Customer will meet the artisan' : meet === 'someone' ? `${a.contact!.name} will meet the artisan` : 'Nobody at the address: customer will let the artisan start from their phone', 'customer');
    if (job.status === 'funded') {
      const artisan = await getArtisan(deps, job.artisanId, c);
      if (meet === 'someone' && !a.codeSentAt) queueCodeSms(deps, job, whoComes(artisan, job), effects);
      if (changed) await systemMessage(deps, jobId, meet === 'me' ? 'The customer will meet you at the door.' : meet === 'someone' ? `${a.contact!.name} will meet you at the door.` : 'Nobody will be at the address. When you check in, the customer lets you start from their phone.', c);
    }
    await saveJob(deps, job, c);
    return jobView(job, s);
  });
}

export async function resendDoorCode(deps: Deps, s: Session, jobId: string) {
  return inTx(deps, async (c, effects) => {
    const job = await getJob(deps, jobId, c, true);
    must(job, s, 'customer');
    const a = job.arrival;
    if (job.status !== 'funded' || !a || a.clearedAt) throw ruleViolation('There’s no door code to send right now.');
    if (a.meet !== 'someone' || !a.contact) throw ruleViolation('The code is on your job page. Give it to the artisan once you’ve checked their face.');
    if (a.codeSentAt && deps.now() - new Date(a.codeSentAt).getTime() < RESEND_GAP_MS) throw tooMany('The code was just sent. Wait a minute before sending it again.');
    queueCodeSms(deps, job, whoComes(await getArtisan(deps, job.artisanId, c), job), effects);
    await saveJob(deps, job, c);
    return jobView(job, s);
  });
}

/** "I'm running late": the artisan waits 15 or 30 more minutes, once per job. */
export async function runningLate(deps: Deps, s: Session, jobId: string, minutes: number) {
  return inTx(deps, async (c) => {
    const job = await getJob(deps, jobId, c, true);
    must(job, s, 'customer');
    const err = A.runningLateProblem(job, minutes, deps.now());
    if (err) throw ruleViolation(err, 'cannot_be_late');
    job.arrival = { ...job.arrival!, late: { minutes, at: iso(deps) }, noShowReadyNotified: false };
    tl(deps, job, `Customer is running late: ${minutes} more minutes`, 'customer');
    await saveJob(deps, job, c);
    await systemMessage(deps, jobId, `The customer is running late and asked for ${minutes} more minutes. The wait at the door is ${minutes} minutes longer.`, c);
    await notify(deps, job.artisanId, 'Customer running late', `${minutes} more minutes for “${job.title}”. They’re on the way.`, `/arrive/${jobId}`, c);
    return jobView(job, s);
  });
}

// ---------------------------------------------------------------------------
// Artisan at the door
// ---------------------------------------------------------------------------
export async function arriveAtJob(deps: Deps, s: Session, jobId: string, pos: { lat: number; lng: number; mocked?: boolean }) {
  return inTx(deps, async (c, effects) => {
    const job = await getJob(deps, jobId, c, true);
    must(job, s, 'artisan');
    const stage = A.arrivalStage(job, deps.now());
    if (stage === 'not_due') throw ruleViolation(job.status === 'funded' ? 'You can check in from 1 hour before the agreed time.' : 'This job isn’t waiting for you to arrive.', 'arrival_not_due');
    if (stage !== 'arrive') return jobView(job, s);
    if (pos.mocked) throw ruleViolation('Turn off any app that changes your location, then check in again.', 'mock_location');
    if (!validPosition(pos)) throw ruleViolation('Sleek couldn’t read your location. Step outside and try again.', 'bad_position');
    const d = A.checkDistance(job.address, pos);
    if (!d.ok) throw ruleViolation(`You’re ${d.km} km from the job address. Tap “I’ve arrived” when you’re at the door.`, 'too_far', { km: d.km });
    const at = iso(deps);
    const a = ensureArrival(job);
    a.arrivedAt = at;
    a.location = { lat: pos.lat, lng: pos.lng, distanceKm: d.km, at };
    tl(deps, job, `Artisan checked in at the address${d.km != null ? ` (${Math.round(d.km * 1000)} m away)` : ''}`, 'artisan');
    await saveJob(deps, job, c);
    await deps.db.query('DELETE FROM job_live_location WHERE job_id = $1', [jobId], c);
    const who = whoComes(await getArtisan(deps, job.artisanId, c), job);
    await notify(deps, job.customerId, `${who} is at the door`, a.meet === 'remote' ? 'Sleek is checking their face now. You’ll be asked to let them start.' : 'Check their face matches the photo in the app, then give them your door code.', `/job/${jobId}`, c);
    if (a.meet === 'someone' && a.contact) {
      const phone = a.contact.phone;
      effects.push(() => deps.sms.send(phone, `Sleek: ${who} is at the door for “${job.title}”. Check their face matches the Sleek photo before you give the code.`));
    }
    return jobView(job, s);
  });
}

/** Lock the start and alert Sleek support. Mutates the job (caller saves). */
async function lockInTx(deps: Deps, c: PoolClient, job: Job, reason: NonNullable<ArrivalCheck['lockReason']>, note: string) {
  const a = job.arrival!;
  if (a.lockedAt) return;
  const alert: SafetyAlert = { id: newId('sos'), userId: job.customerId, role: 'customer', jobId: job.id, kind: 'arrival_check', note, at: iso(deps), status: 'open' };
  await deps.db.query('INSERT INTO safety_alerts (id, user_id, job_id, status, data) VALUES ($1, $2, $3, $4, $5)', [alert.id, job.customerId, job.id, 'open', JSON.stringify(alert)], c);
  a.lockedAt = alert.at;
  a.lockReason = reason;
  a.alertId = alert.id;
  job.safetyAlertIds = [...(job.safetyAlertIds ?? []), alert.id];
  tl(deps, job, `Start blocked, Sleek support alerted: ${note}`, 'system');
  for (const id of await adminIds(deps)) await notify(deps, id, '🚨 Arrival check failed', `${note} Job ${job.id.slice(-6).toUpperCase()} · call both sides now.`, '/safety-queue', c, 'safety');
  await notify(deps, job.customerId, 'Don’t let them start yet', `${reason === 'not_them' ? 'You said the person at the door isn’t your artisan' : reason === 'face' ? 'The face at the door didn’t match the verified ID' : 'Too many wrong door codes were entered'}. Sleek support is calling you now.`, `/job/${job.id}`, c, 'safety');
  await notify(deps, job.artisanId, 'Arrival check: Sleek support will call you', 'Don’t start work. Sleek support has been alerted and will call you and the customer now.', `/arrive/${job.id}`, c, 'safety');
  await systemMessage(deps, job.id, 'The arrival check didn’t pass, so the job can’t start yet. Sleek support has been alerted and is calling both of you now.', c);
  await audit(deps, null, 'arrival.locked', job.id, { reason }, c);
}

async function clearInTx(deps: Deps, c: PoolClient, job: Job, by: NonNullable<ArrivalCheck['clearedBy']>, note?: string) {
  const a = job.arrival!;
  a.clearedAt = iso(deps);
  a.clearedBy = by;
  a.nobodyAt = undefined;
  a.lockedAt = undefined;
  tl(deps, job, by === 'code' ? 'Door code correct: arrival confirmed' : by === 'customer' ? 'Customer confirmed the artisan at the door' : `Sleek support confirmed the arrival: ${note}`, by === 'code' ? 'artisan' : by === 'customer' ? 'customer' : 'admin');
  const who = whoComes(await getArtisan(deps, job.artisanId, c), job);
  await systemMessage(deps, job.id, `Arrival confirmed${by === 'code' ? ' with the door code' : by === 'customer' ? ' by the customer' : ' by Sleek support'}. ${who} can start work.`, c);
  await notify(deps, job.artisanId, 'Arrival confirmed', 'You can start work now.', `/job/${job.id}`, c);
  if (by !== 'customer') await notify(deps, job.customerId, `${who} is checked in`, `Face matched and ${by === 'code' ? 'the door code was right' : 'Sleek support confirmed it'}. They can start work.`, `/job/${job.id}`, c);
}

/** The live selfie at the door, matched to the verified ID of whoever is assigned (the worker on team jobs). */
export async function arrivalSelfie(deps: Deps, s: Session, jobId: string, mediaId: string) {
  // 1. Check the stage and use up the photo (a photo counts once, and must have been taken just now).
  const prep = await deps.db.tx(async (c) => {
    const job = await getJob(deps, jobId, c, true);
    must(job, s, 'artisan');
    const stage = A.arrivalStage(job, deps.now());
    if (stage !== 'selfie') throw ruleViolation(stage === 'locked' ? 'Sleek support is checking this arrival.' : 'Check in at the address first.', 'arrival_stage');
    const [m] = await claimMedia(deps, c, s.userId, [mediaId], ['arrival_selfie']);
    if (deps.now() - new Date(m.capturedAt).getTime() > A.SELFIE_MAX_AGE_MIN * 60_000) throw ruleViolation('That selfie is too old. Take a new one at the door.', 'selfie_stale');
    const artisan = await getArtisan(deps, job.artisanId, c);
    const w = job.workerId ? artisan.workers.find((x) => x.id === job.workerId) : undefined;
    const idv = (w?.identity ?? artisan.identity) as Artisan['identity'] & { selfieRef?: string; recordPhotoRef?: string };
    // Matched to the live face check (and the ID once it's added): before the ID check, the face check is all there is.
    if (idv.liveness !== 'passed') throw ruleViolation('Do your live face check first. Open Verification.', 'not_verified');
    return { uri: m.uri, ref: idv.selfieRef ?? idv.recordPhotoRef ?? 'verified_id', workerId: w?.id };
  });
  // 2. Ask the identity provider (outside the transaction: it's a network call).
  const live = await deps.identity.checkLiveness({ mediaUris: [prep.uri], challenges: ['face'] });
  const score = live.passed ? (await deps.identity.faceMatch({ selfieRef: prep.uri, referenceRef: prep.ref })).score : 0;
  const passed = live.passed && score >= A.ARRIVAL_FACE_MIN;
  // 3. Record it; two failures block the start and alert support.
  return deps.db.tx(async (c) => {
    const job = await getJob(deps, jobId, c, true);
    if (A.arrivalStage(job, deps.now()) !== 'selfie') return { passed: false, score, job: jobView(job, s) };
    const a = job.arrival!;
    const tries = (a.selfie?.tries ?? 0) + 1;
    a.selfie = { uri: prep.uri, score, passed, at: iso(deps), workerId: prep.workerId, tries };
    tl(deps, job, passed ? `Arrival selfie matched the verified ID (${Math.round(score * 100)}%)` : live.passed ? `Arrival selfie didn’t match the verified ID (${Math.round(score * 100)}%)` : 'Arrival selfie failed the live-person check', 'artisan');
    if (passed && a.meet === 'remote') {
      const who = whoComes(await getArtisan(deps, job.artisanId, c), job);
      await notify(deps, job.customerId, `Let ${who} start?`, `Their face matches their verified ID (${Math.round(score * 100)}%) and they’re at your address. Open the job to let them start.`, `/job/${jobId}`, c);
    } else if (!passed && tries >= A.FACE_TRIES) {
      await lockInTx(deps, c, job, 'face', live.passed ? `Arrival selfie didn’t match the verified ID twice (${Math.round(score * 100)}%).` : 'Arrival selfie failed the live-person check twice.');
    }
    await saveJob(deps, job, c);
    return { passed, score, triesLeft: Math.max(0, A.FACE_TRIES - tries), job: jobView(job, s) };
  });
}

export async function enterDoorCode(deps: Deps, s: Session, jobId: string, code: string) {
  const out = await deps.db.tx(async (c) => {
    const job = await getJob(deps, jobId, c, true);
    must(job, s, 'artisan');
    const stage = A.arrivalStage(job, deps.now());
    if (stage === 'locked') throw ruleViolation('Sleek support has been alerted. Don’t start work: they’ll call you shortly.', 'arrival_locked');
    if (stage !== 'code') throw ruleViolation(stage === 'waiting_customer' ? 'The customer lets you start from their phone.' : 'Take your selfie first.', 'arrival_stage');
    const clean = code.replace(/\D/g, '');
    if (clean.length !== 4) throw badRequest('The door code has 4 digits.');
    const a = job.arrival!;
    if (clean === a.code) {
      await clearInTx(deps, c, job, 'code');
      await saveJob(deps, job, c);
      return { ok: true as const, job };
    }
    a.wrongCodes += 1;
    tl(deps, job, `Wrong door code entered (${a.wrongCodes} of ${A.DOOR_CODE_TRIES})`, 'artisan');
    if (a.wrongCodes >= A.DOOR_CODE_TRIES) await lockInTx(deps, c, job, 'codes', `${A.DOOR_CODE_TRIES} wrong door codes entered at the address.`);
    await saveJob(deps, job, c);
    return { ok: false as const, left: A.codeTriesLeft(a) };
  });
  // The wrong try is saved before we say no.
  if (!out.ok) {
    if (out.left === 0) throw ruleViolation('That’s 4 wrong codes. Sleek support has been alerted and will call you and the customer now. Don’t start work.', 'arrival_locked', { triesLeft: 0 });
    throw ruleViolation(`That code isn’t right. ${out.left} ${out.left === 1 ? 'try' : 'tries'} left. Ask the person at the door to read it from their app or SMS.`, 'wrong_code', { triesLeft: out.left });
  }
  return jobView(out.job, s);
}

export async function confirmArrival(deps: Deps, s: Session, jobId: string, itsThem: boolean) {
  return deps.db.tx(async (c) => {
    const job = await getJob(deps, jobId, c, true);
    must(job, s, 'customer');
    const a = job.arrival;
    if (job.status !== 'funded' || !a?.arrivedAt || a.clearedAt) throw ruleViolation('Nobody is waiting at the door.');
    if (a.lockedAt) throw ruleViolation('Sleek support is already on it and will call you.', 'arrival_locked');
    if (!itsThem) await lockInTx(deps, c, job, 'not_them', 'The customer said the person at the door is not the artisan in the app.');
    else {
      if (!a.selfie?.passed) throw ruleViolation('Wait for their selfie check to finish.', 'arrival_stage');
      await clearInTx(deps, c, job, 'customer');
    }
    await saveJob(deps, job, c);
    return jobView(job, s);
  });
}

// ---------------------------------------------------------------------------
// Nobody at the door → customer no-show
// ---------------------------------------------------------------------------
export async function reportNobodyHere(deps: Deps, s: Session, jobId: string) {
  return inTx(deps, async (c, effects) => {
    const job = await getJob(deps, jobId, c, true);
    must(job, s, 'artisan');
    const stage = A.arrivalStage(job, deps.now());
    if (stage !== 'code' && stage !== 'waiting_customer') throw ruleViolation('Check in and take your selfie first, so Sleek has proof you were here.', 'arrival_stage');
    const a = job.arrival!;
    if (a.nobodyAt) return jobView(job, s);
    a.nobodyAt = iso(deps);
    const until = new Date(A.noShowReadyAt(job)!).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos' });
    tl(deps, job, `Artisan reported nobody at the door; ${A.NO_SHOW_WAIT_MIN}-minute wait started`, 'artisan');
    await saveJob(deps, job, c);
    const who = whoComes(await getArtisan(deps, job.artisanId, c), job);
    await systemMessage(deps, jobId, `${who} is at the door and nobody has answered. They’ll wait until ${until}. If nobody comes, it counts as a no-show: the booking fee goes to them, plus 10% of the job price for the trip.`, c);
    await notify(deps, job.customerId, `${who} is waiting at your door`, `Nobody has answered. They’ll wait until ${until}. After that it counts as a no-show and the booking fee goes to them.`, `/job/${jobId}`, c);
    if (a.meet === 'someone' && a.contact) {
      const phone = a.contact.phone;
      effects.push(() => deps.sms.send(phone, `Sleek: ${who} is waiting at the door for “${job.title}” until ${until}.`));
    }
    return jobView(job, s);
  });
}

export async function closeNoShow(deps: Deps, s: Session, jobId: string) {
  return inTx(deps, async (c, effects) => {
    const job = await getJob(deps, jobId, c, true);
    must(job, s, 'artisan');
    if (!A.canCloseNoShow(job, deps.now())) throw ruleViolation(A.noShowReadyAt(job) ? `Wait ${A.NO_SHOW_WAIT_MIN} minutes after you reported nobody at the door, counted from the booked time if you came early.` : 'Tell Sleek nobody is at the door first.', 'no_show_not_ready', { readyAt: A.noShowReadyAt(job) });
    const at = iso(deps);
    const price = job.pricePool.locked?.amount ?? 0;
    const held = job.escrow.state === 'held' ? job.escrow.amount : 0;
    // Every fee goes to the artisan in full, held with the trip payment for the 14-day appeal window:
    // nothing reaches their earnings (or Sleek's revenue report) until releaseNoShowInTx.
    const heldFeeIds = (job.fees ?? []).filter((f) => f.status === 'held').map((f) => f.id);
    for (const id of heldFeeIds) await Big.releaseFeeInTx(deps, c, job, id, 'customer no-show', true);
    const released = (job.fees ?? []).filter((f) => f.status === 'released');
    const feeGross = released.reduce((t, f) => t + f.amount, 0);
    const feeNet = released.reduce((t, f) => t + (f.toArtisan ?? 0), 0);
    const heldFeeNet = released.filter((f) => heldFeeIds.includes(f.id)).reduce((t, f) => t + (f.toArtisan ?? 0), 0);
    const sp = A.noShowSplit(price, held, feeGross);
    const split = await previewLine(deps, c, 'cancellation_fee', sp.trip);
    const tripNet = split ? split.artisanShare / 100 : 0;
    const tripCommission = split ? split.sleekCommission / 100 : 0;
    if (job.escrow.state === 'held') job.escrow = { ...job.escrow, state: sp.trip > 0 ? 'partially_refunded' : 'refunded', refundedToCustomer: sp.refund, releasedToArtisan: tripNet, commission: tripCommission, releasedAt: at };
    Big.settleHeldPart(job, 'refunded', at);
    job.status = 'cancelled';
    job.cancellation = { by: 'customer', reason: 'Nobody at the door: customer no-show', at, refundAmount: sp.refund, artisanCompensation: sp.trip };
    job.noShow = { at, waitedFrom: job.arrival!.nobodyAt!, feeToArtisan: feeGross, tripToArtisan: sp.trip, artisanNet: feeNet + tripNet, refunded: sp.refund, payout: { amount: heldFeeNet + tripNet, status: 'held', releaseAt: A.noShowReleaseAt(at), feeIds: heldFeeIds } };
    tl(deps, job, `Closed as a customer no-show after a ${A.NO_SHOW_WAIT_MIN}-minute wait`, 'artisan');
    await saveJob(deps, job, c);
    await deps.db.query('DELETE FROM job_live_location WHERE job_id = $1', [jobId], c);
    const chargeRef = job.escrow.paymentRef;
    if (chargeRef && sp.refund > 0) effects.push(() => issueRefund(deps, chargeRef, sp.refund, job.id, 'Customer no-show'));
    const who = whoComes(await getArtisan(deps, job.artisanId, c), job);
    await systemMessage(deps, jobId, `Nobody came to the door, so this is a customer no-show. ${feeGross ? `The ${naira(feeGross)} fee goes to ${who}` : 'Nothing was paid in fees'}${sp.trip ? `, plus ${naira(sp.trip)} for the trip` : ''}.${sp.refund ? ` ${naira(sp.refund)} is refunded to the customer.` : ''} It stays in Sleek Protect Pay for ${A.NO_SHOW_HOLD_DAYS} days, while the customer can appeal, then it’s paid to ${who}.`, c);
    await notify(deps, job.customerId, 'Marked as a no-show', `${who} waited ${A.NO_SHOW_WAIT_MIN} minutes at your door.${sp.refund ? ` ${naira(sp.refund)} is on its way back to you.` : ''} Think this is wrong? Appeal within ${A.NO_SHOW_APPEAL_DAYS} days.`, `/no-show/${jobId}`, c, 'payments');
    await notify(deps, job.artisanId, 'No-show closed', `${naira(heldFeeNet + tripNet)} for “${job.title}” is protected in Sleek Protect Pay and comes to your earnings on ${new Date(job.noShow.payout!.releaseAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' })}, once the customer’s ${A.NO_SHOW_APPEAL_DAYS} days to appeal are over.`, '/earnings', c, 'payments');
    await audit(deps, s.userId, 'job.no_show', job.id, { trip: sp.trip, refund: sp.refund, fees: feeGross }, c);
    return jobView(job, s);
  });
}

export async function appealNoShow(deps: Deps, s: Session, jobId: string, text: string, evidenceMediaIds: string[]) {
  return deps.db.tx(async (c) => {
    const job = await getJob(deps, jobId, c, true);
    must(job, s, 'customer');
    if (!job.noShow) throw ruleViolation('This job wasn’t closed as a no-show.');
    if (job.noShow.appeal) throw ruleViolation('You’ve already appealed. Sleek will tell you the decision.', 'already_appealed');
    if (!A.canAppealNoShow(job, deps.now())) throw ruleViolation(`Appeals close ${A.NO_SHOW_APPEAL_DAYS} days after the no-show.`, 'appeal_closed');
    if (text.trim().length < 15) throw badRequest('Tell Sleek what happened, in a sentence or two.');
    const m = moderateMessage(text);
    if (!m.allowed) throw ruleViolation(m.warning!, 'message_blocked');
    const evidence = await claimMedia(deps, c, s.userId, evidenceMediaIds, ['dispute_evidence']);
    job.noShow = { ...job.noShow, appeal: { text: text.trim(), evidence, at: iso(deps), status: 'open' } };
    tl(deps, job, 'Customer appealed the no-show', 'customer');
    await saveJob(deps, job, c);
    for (const id of await adminIds(deps)) await notify(deps, id, 'No-show appeal', `Job ${job.id.slice(-6).toUpperCase()} · “${job.title}”`, '/disputes', c);
    await notify(deps, job.artisanId, 'The customer appealed the no-show', 'Sleek will check your check-in, selfie, the chat and the job’s timeline, and tell you the decision.', `/job/${jobId}`, c);
    await audit(deps, s.userId, 'no_show.appeal', job.id, {}, c);
    return jobView(job, s);
  });
}

// ---------------------------------------------------------------------------
// Sleek support
// ---------------------------------------------------------------------------
export async function adminArrival(deps: Deps, s: Session, jobId: string, action: 'let_start' | 'new_code', note: string) {
  if (s.role !== 'admin') throw forbidden('Admins only.');
  if (note.trim().length < 5) throw badRequest('Note what you checked with both sides.');
  return inTx(deps, async (c, effects) => {
    const job = await getJob(deps, jobId, c, true);
    const a = job.arrival;
    if (!a) throw notFound('No arrival check on this job.');
    if (a.clearedAt) throw ruleViolation('This arrival is already cleared.');
    if (job.status !== 'funded') throw ruleViolation('The job isn’t waiting to start.');
    const alertId = a.alertId;
    if (action === 'let_start') {
      if (!a.arrivedAt) throw ruleViolation('The artisan hasn’t checked in at the address yet.');
      await clearInTx(deps, c, job, 'support', note.trim());
    } else {
      const faceLock = a.lockReason === 'face' || a.lockReason === 'not_them';
      a.code = A.makeDoorCode(rand);
      a.wrongCodes = 0;
      a.lockedAt = undefined;
      a.lockReason = undefined;
      a.codeSentAt = undefined;
      if (faceLock) a.selfie = undefined;
      tl(deps, job, `Sleek support sent a new door code: ${note.trim()}`, 'admin');
      if (a.meet === 'someone') queueCodeSms(deps, job, whoComes(await getArtisan(deps, job.artisanId, c), job), effects);
      await notify(deps, job.customerId, 'New door code', 'Sleek support made a new door code. It’s on the job page.', `/job/${jobId}`, c, 'safety');
      await notify(deps, job.artisanId, 'Try the arrival check again', faceLock ? 'Sleek support reset your check. Take a new selfie in good light, then enter the new door code.' : 'Sleek support sent the customer a new door code. Ask for it and enter it.', `/arrive/${jobId}`, c, 'safety');
    }
    await saveJob(deps, job, c);
    if (alertId) await deps.db.query("UPDATE safety_alerts SET status = 'resolved', data = data || jsonb_build_object('status', 'resolved', 'handledBy', $2::text, 'handledAt', $3::text) WHERE id = $1", [alertId, s.userId, iso(deps)], c);
    await audit(deps, s.userId, `arrival.${action}`, jobId, { note: note.trim() }, c);
    return job;
  });
}

export async function decideNoShowAppeal(deps: Deps, s: Session, jobId: string, decision: 'upheld' | 'reversed', note: string) {
  if (s.role !== 'admin') throw forbidden('Admins only.');
  if (note.trim().length < 10) throw badRequest('Explain the decision in a sentence: both sides see it.');
  return inTx(deps, async (c, effects) => {
    const job = await getJob(deps, jobId, c, true);
    const n = job.noShow;
    const ap = n?.appeal;
    if (!n || !ap) throw notFound('No appeal on this job.');
    if (ap.status !== 'open') throw ruleViolation('This appeal is already decided.', 'already_decided');
    const returned = decision === 'reversed' ? n.feeToArtisan + n.tripToArtisan : 0;
    // Held money goes straight back; only what was already paid to the artisan comes out of their earnings.
    const debit = decision === 'reversed' ? A.noShowReversalDebit(n) : 0;
    const payout = n.payout && decision === 'reversed' && n.payout.status === 'held' ? { ...n.payout, status: 'returned' as const } : n.payout;
    job.noShow = { ...n, payout, appeal: { ...ap, status: decision, decidedAt: iso(deps), by: s.userId, note: note.trim(), returned } };
    tl(deps, job, decision === 'reversed' ? `Sleek upheld the customer’s appeal: ${naira(returned)} returned` : 'Sleek kept the no-show decision', 'admin');
    await saveJob(deps, job, c);
    if (decision === 'reversed') {
      if (debit > 0) await deps.db.query("INSERT INTO ledger (id, artisan_id, job_id, type, amount, note) VALUES ($1, $2, $3, 'no_show_reversal', $4, $5)", [newId('led'), job.artisanId, job.id, -debit, `No-show appeal upheld: ${job.title}`], c);
      // Money back to where it came from: the trip from the job payment, each fee from its own payment.
      const chargeRef = job.escrow.paymentRef;
      if (chargeRef && n.tripToArtisan > 0) effects.push(() => issueRefund(deps, chargeRef, n.tripToArtisan, job.id, 'No-show appeal upheld'));
      for (const f of job.fees ?? []) if (f.status === 'released' && f.reference) {
        const ref = f.reference;
        effects.push(() => issueRefund(deps, ref, f.amount, job.id, 'No-show appeal upheld'));
      }
      await notify(deps, job.customerId, 'Appeal upheld', `${naira(returned)} is on its way back to you. ${note.trim()}`, `/no-show/${jobId}`, c, 'payments');
      await notify(deps, job.artisanId, 'No-show reversed', `Sleek upheld the customer’s appeal on “${job.title}”. ${debit > 0 ? `${naira(debit)} comes back out of your earnings.` : 'The money that was on hold goes back to the customer.'} ${note.trim()}`, `/job/${jobId}`, c, 'payments');
    } else {
      await releaseNoShowInTx(deps, c, job, 'appeal not upheld');
      await notify(deps, job.customerId, 'Appeal not upheld', `The no-show on “${job.title}” stands. ${note.trim()}`, `/no-show/${jobId}`, c);
      await notify(deps, job.artisanId, 'No-show confirmed', `Sleek checked the proof and the no-show on “${job.title}” stands.`, `/job/${jobId}`, c);
    }
    await audit(deps, s.userId, `no_show.${decision}`, jobId, { returned, note: note.trim() }, c);
    return job;
  });
}

export async function noShowAppeals(deps: Deps, s: Session) {
  if (s.role !== 'admin') throw forbidden('Admins only.');
  const rows = await deps.db.query<{ data: Job }>("SELECT data FROM jobs WHERE data->'noShow'->'appeal' IS NOT NULL ORDER BY CASE data->'noShow'->'appeal'->>'status' WHEN 'open' THEN 0 ELSE 1 END, updated_at DESC LIMIT 200");
  return rows.map((r) => r.data);
}

// ---------------------------------------------------------------------------
// Rules other parts of the server use
// ---------------------------------------------------------------------------
/** 3 no-shows in 90 days: the full price must be paid for the next 60 days (no paying in parts). */
export async function customerMustPayInFull(deps: Deps, customerId: string, c?: PoolClient): Promise<boolean> {
  const rows = await deps.db.query<{ at: string; status: string | null }>(
    "SELECT data->'noShow'->>'at' AS at, data->'noShow'->'appeal'->>'status' AS status FROM jobs WHERE customer_id = $1 AND data ? 'noShow' AND (data->'noShow'->>'at')::timestamptz >= $2",
    [customerId, new Date(deps.now() - (A.REPEAT_WINDOW_DAYS + A.PAY_IN_FULL_DAYS) * 86_400_000).toISOString()],
    c,
  );
  return A.mustPayInFull(rows.filter((r) => r.status !== 'reversed').map((r) => r.at), deps.now());
}

/**
 * Held no-show money goes to the artisan: the revenue lines are written now (not at close), then one
 * earnings entry. Saves the job.
 */
export async function releaseNoShowInTx(deps: Deps, c: PoolClient, job: Job, why: string) {
  const n = job.noShow;
  const p = n?.payout;
  if (!n || !p || p.status !== 'held') return;
  for (const f of job.fees ?? []) {
    if (p.feeIds.includes(f.id)) await recordLine(deps, c, { sourceType: 'job', sourceId: job.id, lineType: FEE_LINE[f.type], grossNaira: f.amount, payeeId: job.artisanId });
  }
  await recordLine(deps, c, { sourceType: 'job', sourceId: `${job.id}:no_show`, lineType: 'cancellation_fee', grossNaira: n.tripToArtisan, payeeId: job.artisanId });
  if (p.amount > 0) await deps.db.query("INSERT INTO ledger (id, artisan_id, job_id, type, amount, note) VALUES ($1, $2, $3, 'no_show_payout', $4, $5)", [newId('led'), job.artisanId, job.id, p.amount, `No-show payment: ${job.title}`], c);
  job.noShow = { ...n, payout: { ...p, status: 'paid', paidAt: iso(deps) } };
  tl(deps, job, `No-show payment released to the artisan (${why})`, 'system');
  await saveJob(deps, job, c);
  await notify(deps, job.artisanId, 'No-show payment released', `${naira(p.amount)} for “${job.title}” is in your earnings.`, '/earnings', c, 'payments');
}

/** Scheduler: pay out held no-show money once the 14-day appeal window is over (never while an appeal is open). */
export async function releaseHeldNoShows(deps: Deps): Promise<string[]> {
  const rows = await deps.db.query<{ id: string }>(
    "SELECT id FROM jobs WHERE data->'noShow'->'payout'->>'status' = 'held' AND (data->'noShow'->'payout'->>'releaseAt')::timestamptz <= $1 AND COALESCE(data->'noShow'->'appeal'->>'status', '') <> 'open'",
    [new Date(deps.now()).toISOString()],
  );
  const ids: string[] = [];
  for (const r of rows) {
    await deps.db.tx(async (c) => {
      const job = await getJob(deps, r.id, c, true);
      if (!A.noShowReleaseDue(job, deps.now())) return;
      await releaseNoShowInTx(deps, c, job, `${A.NO_SHOW_HOLD_DAYS}-day appeal window over`);
      ids.push(job.id);
    });
  }
  return ids;
}

/** Scheduler: tell the artisan once the 30-minute wait is over. */
export async function notifyNoShowReady(deps: Deps): Promise<string[]> {
  const cutoff = new Date(deps.now() - A.NO_SHOW_WAIT_MIN * 60_000).toISOString();
  const rows = await deps.db.query<{ id: string }>(
    "SELECT id FROM jobs WHERE status = 'funded' AND data->'arrival'->>'nobodyAt' IS NOT NULL AND data->'arrival'->>'clearedAt' IS NULL AND data->'arrival'->>'lockedAt' IS NULL AND COALESCE(data->'arrival'->>'noShowReadyNotified', 'false') <> 'true' AND (data->'arrival'->>'nobodyAt')::timestamptz <= $1",
    [cutoff],
  );
  const ids: string[] = [];
  for (const r of rows) {
    await deps.db.tx(async (c) => {
      const job = await getJob(deps, r.id, c, true);
      if (!job.arrival || !A.canCloseNoShow(job, deps.now()) || job.arrival.noShowReadyNotified) return;
      job.arrival.noShowReadyNotified = true;
      await saveJob(deps, job, c);
      await notify(deps, job.artisanId, 'You can close it as a no-show', `You’ve waited ${A.NO_SHOW_WAIT_MIN} minutes at the door for “${job.title}”. Close it as a no-show, or keep waiting if the customer is on the way.`, `/arrive/${job.id}`, c);
      ids.push(job.id);
    });
  }
  return ids;
}
