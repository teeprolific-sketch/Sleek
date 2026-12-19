import { defaultFeeType } from '../data/categories';
import { splitNaira, type LineType } from './money';
import { emptyPool } from './pricePool';
import type { Artisan, FeeRule, FeeType, Job, JobFee, RequestKind, TradeFees } from './types';

/**
 * Fees on a job. Sleek never sets a fixed fee: every amount is the artisan's.
 *
 * - Booking fee: the usual fee before work, set by the artisan per kind of request.
 *   The customer pays it after the artisan accepts and before the chat opens. It
 *   stays protected until the price is agreed:
 *     · the artisan, team or agency doesn't reply within 3 hours → full refund;
 *     · the artisan declines or cancels → full refund;
 *     · the customer changes their mind within 3 hours of paying → full refund
 *       (even if the artisan already replied);
 *     · after that, the customer no longer needs the job → half back, half to
 *       the artisan for the time they set aside (the customer is told why).
 *   The same rules apply to an inspection or consultation fee paid before work.
 * - Inspection / consultancy fee: requested by the artisan inside the chat when
 *   the problem needs it (Sleek AI suggests when). Agreed in the price pool like
 *   the job price, then paid into Sleek Protect Pay and released when the
 *   artisan marks the inspection or consultation done.
 * - Fee rules: for each kind of request (repair, installation, big project,
 *   advice) the artisan picks the fee the customer pays BEFORE anything happens
 *   (none, booking, inspection or consultation), its amount, and whether it is
 *   taken off the job price later. Sleek sets the most anyone can charge.
 * - Sleek keeps 20% (configurable) of every fee and every job payment.
 */

export const FEE_LABEL: Record<FeeType, string> = { booking: 'Booking fee', consultancy: 'Consultation fee', inspection: 'Inspection fee' };
export const FEE_HELP: Record<FeeType, string> = {
  booking: 'Paid before the chat opens. It holds the artisan’s time for you.',
  consultancy: 'For advice, design or planning before the work is priced.',
  inspection: 'For the artisan to come and see the problem before quoting.',
};
/** A request the artisan never accepts closes after this long. */
export const ACCEPT_HOURS = 3;
/** A paid fee is refunded in full if the artisan doesn't reply within this many hours. */
export const ENGAGE_HOURS = 3;
/** The customer can change their mind for a full refund within this many hours of paying a fee. */
export const FREE_CANCEL_HOURS = 3;
/** A request with a paid fee but no agreed price closes after this many days (as if the customer walked away). */
export const STALE_DAYS = 7;
/** Share of a protected fee returned when the customer no longer needs the job. */
export const CUSTOMER_CANCEL_REFUND = 0.5;

/** The artisan's fees for a trade. Unset means no booking fee; inspection/consultancy amounts are only prefills. */
export function tradeFees(artisan: Pick<Artisan, 'fees'>, categoryId: string): TradeFees {
  return { booking: 0, ...artisan.fees?.[categoryId] };
}

export function validateFeeAmount(amount: number, allowZero = false): string | null {
  if (!Number.isFinite(amount) || amount < 0) return 'Enter an amount in naira.';
  if (!allowZero && amount < 1) return 'Enter an amount in naira.';
  if (!Number.isSafeInteger(Math.round(amount * 100))) return 'That amount is too large to process.';
  return null;
}

export const FEE_LINE: Record<FeeType, LineType> = { booking: 'booking_fee', consultancy: 'consultation_fee', inspection: 'inspection_fee' };

/** Split any fee line: Sleek's commission (rounded down to the kobo) and the professional's share. */
export function feeSplit(amount: number, rate: number, line: LineType = 'booking_fee'): { commission: number; toArtisan: number } {
  return splitNaira(line, amount, rate);
}

/** The fee paid before the chat opens: a booking fee, or an upfront inspection / consultation fee from the artisan's rules. */
export const bookingFeeOf = (job: Pick<Job, 'fees'>) => job.fees?.find((f) => f.upfront || f.type === 'booking');

export const REQUEST_KINDS: { id: RequestKind; label: string; short: string; icon: string }[] = [
  { id: 'repair', label: 'Repair a fault', short: 'Repairs', icon: 'construct-outline' },
  { id: 'install', label: 'New installation', short: 'Installations', icon: 'hammer-outline' },
  { id: 'project', label: 'Big project', short: 'Big projects', icon: 'business-outline' },
  { id: 'advice', label: 'Advice or design', short: 'Advice', icon: 'bulb-outline' },
];
export const kindLabel = (k: RequestKind) => REQUEST_KINDS.find((x) => x.id === k)!.label;

/** Guess the kind of request from what the customer wrote or said. */
export function detectKind(text: string): RequestKind {
  const t = text.toLowerCase();
  if (/(renovat|build|construct|project|whole (house|flat|apartment)|full (house|flat|apartment)|rewir|tiling the|extension|fence|roof(ing)? the)/.test(t)) return 'project';
  if (/(design|plan|advice|consult|layout|estimate|quote for|how much (would|will)|branding)/.test(t)) return 'advice';
  if (/(install|fix (a|new)|fit (a|new)|mount|new (ac|tap|socket|light|door|fan|tank|heater)|set up|setup|replace)/.test(t)) return 'install';
  return 'repair';
}

/** What this artisan charges before work for this kind of request (null = nothing before work). */
export function upfrontRule(artisan: Pick<Artisan, 'fees'>, categoryId: string, kind: RequestKind): FeeRule | null {
  const f = tradeFees(artisan, categoryId);
  if (f.byKind) {
    const r = f.byKind[kind];
    return r && r.type !== 'none' && r.amount > 0 ? r : null;
  }
  return f.booking > 0 ? { type: 'booking', amount: f.booking } : null;
}

export function newUpfrontFee(rule: FeeRule | null, id: string): JobFee | null {
  if (!rule || rule.type === 'none' || rule.amount <= 0) return null;
  return { id, type: rule.type, amount: Math.round(rule.amount), status: 'unpaid', pool: emptyPool(), upfront: true, credit: !!rule.credit };
}

/** Default most-anyone-can-charge before work, per fee type. Sleek can change these. */
export const DEFAULT_FEE_CAPS: Record<FeeType, number> = { booking: 10_000, inspection: 50_000, consultancy: 200_000 };

/** Check a fee rule against Sleek's caps. */
export function ruleError(rule: FeeRule, caps: Partial<Record<FeeType, number>> = DEFAULT_FEE_CAPS): string | null {
  if (rule.type === 'none') return null;
  const bad = validateFeeAmount(rule.amount);
  if (bad) return bad;
  if (rule.amount < 500) return `${FEE_LABEL[rule.type]}: at least ₦500.`;
  const cap = caps[rule.type] ?? DEFAULT_FEE_CAPS[rule.type];
  if (rule.amount > cap) return `${FEE_LABEL[rule.type]}: Sleek allows up to ₦${cap.toLocaleString('en-NG')}.`;
  return null;
}

/** Short summary for a profile: "Repairs: inspection ₦5,000 · Big projects: consultancy ₦15,000". */
export function feeSummary(artisan: Pick<Artisan, 'fees'>, categoryId: string): string {
  const f = tradeFees(artisan, categoryId);
  if (!f.byKind) return f.booking ? `Booking fee ₦${f.booking.toLocaleString('en-NG')}` : 'No fee before work';
  const parts = REQUEST_KINDS.map((k) => ({ k, r: upfrontRule(artisan, categoryId, k.id) })).filter((x) => x.r);
  if (!parts.length) return 'No fee before work';
  return parts.map(({ k, r }) => `${k.short}: ${FEE_LABEL[r!.type as FeeType].replace(' fee', '').toLowerCase()} ₦${r!.amount.toLocaleString('en-NG')}`).join(' · ');
}

/** Chat is open once the artisan accepted and any booking fee is paid. */
export function chatOpen(job: Pick<Job, 'fees' | 'acceptedAt' | 'status'>): boolean {
  if (!job.acceptedAt) return false;
  const b = bookingFeeOf(job);
  return !b || b.status !== 'unpaid';
}

export function newBookingFee(amount: number, id: string): JobFee | null {
  return amount > 0 ? { id, type: 'booking', amount, status: 'unpaid', pool: emptyPool() } : null;
}

/**
 * Sleek AI: does this problem need an inspection or a consultation before the
 * artisan can price it? Uses the trade’s usual fee and what the customer wrote.
 */
export function suggestFee(categoryId: string, description: string, tradeFeeTypes?: Record<string, FeeType>): { type: 'inspection' | 'consultancy' | 'none'; reason: string } {
  const t = description.toLowerCase();
  const usual = tradeFeeTypes?.[categoryId] ?? defaultFeeType(categoryId);
  const fault = /(not work|won.?t|no dey|spoil|fault|noise|leak|broke|broken|crack|smoke|spark|not start|not cooling|diagnos|check it|come and see|inspect)/.test(t);
  const advice = /(design|plan|advice|consult|renovat|layout|website|branding|event|wedding|quote for a project|estimate)/.test(t);
  if (advice || (usual === 'consultancy' && !fault)) return { type: 'consultancy', reason: 'This sounds like it needs advice or planning before a price can be set.' };
  if (fault || usual === 'inspection') return { type: 'inspection', reason: fault ? 'The problem needs to be seen before the artisan can price the work.' : 'Jobs in this trade usually need an inspection before pricing.' };
  return { type: 'none', reason: 'The artisan can probably price this straight from your description.' };
}

/**
 * Booking fee: released once the price is agreed (the job is going ahead).
 * Inspection / consultation: when marked done; an upfront one also once the price is agreed (it must have happened).
 * A reply from the artisan only stops the 3-hour refund clock.
 */
export function feeReleasable(fee: JobFee, event: 'engaged' | 'done' | 'price_agreed'): boolean {
  if (fee.status !== 'held') return false;
  if (fee.type === 'booking') return event === 'price_agreed';
  return event === 'done' || (!!fee.upfront && event === 'price_agreed');
}

/** Who ends a job before work decides what happens to a protected fee. */
export type FeeCloseBy = 'customer' | 'artisan' | 'no_reply' | 'stale';

/** Is the customer still inside the free change-of-mind window for this fee? */
export function inFreeCancel(fee: Pick<JobFee, 'paidAt'>, now: number): boolean {
  return !!fee.paidAt && now - new Date(fee.paidAt).getTime() <= FREE_CANCEL_HOURS * 3_600_000;
}

/** Hours and minutes left in the free change-of-mind window ("2h 15m"), or null once it's over. */
export function freeCancelLeft(fee: Pick<JobFee, 'paidAt'>, now: number): string | null {
  if (!inFreeCancel(fee, now)) return null;
  const mins = Math.max(1, Math.ceil((new Date(fee.paidAt!).getTime() + FREE_CANCEL_HOURS * 3_600_000 - now) / 60_000));
  const h = Math.floor(mins / 60);
  return h ? `${h}h ${mins % 60}m` : `${mins}m`;
}

/** Split a protected fee when the job closes before work (naira). */
export function feeOnClose(fee: Pick<JobFee, 'amount' | 'status' | 'paidAt'>, by: FeeCloseBy, now: number = Date.now()): { refund: number; kept: number } {
  if (fee.status !== 'held') return { refund: 0, kept: 0 };
  if (by === 'customer' && inFreeCancel(fee, now)) return { refund: fee.amount, kept: 0 };
  if (by === 'customer' || by === 'stale') {
    const refund = Math.round(fee.amount * CUSTOMER_CANCEL_REFUND);
    return { refund, kept: fee.amount - refund };
  }
  return { refund: fee.amount, kept: 0 };
}

/** What the customer is told before cancelling with a protected fee (null when nothing is protected). */
export function feeCancelNote(job: Pick<Job, 'fees'>, artisanFirstName: string, now: number = Date.now()): string | null {
  const f = job.fees?.find((x) => x.status === 'held');
  if (!f) return null;
  const { refund, kept } = feeOnClose(f, 'customer', now);
  const n = (v: number) => `₦${v.toLocaleString('en-NG')}`;
  if (!kept) return `You’re within ${FREE_CANCEL_HOURS} hours of paying, so all ${n(refund)} of your ${FEE_LABEL[f.type].toLowerCase()} comes back to you.`;
  return `${n(refund)} of your ${FEE_LABEL[f.type].toLowerCase()} comes back to you. ${n(kept)} goes to ${artisanFirstName}: they set this time aside for you and turned other work away.`;
}

/** Requests never accepted, fees paid but never followed by a reply, or left with no agreed price. */
export function requestExpired(job: Job, now: number): 'not_accepted' | 'no_reply' | 'stale' | null {
  if (job.status !== 'requested') return null;
  if (!job.acceptedAt) return now - new Date(job.createdAt).getTime() > ACCEPT_HOURS * 3_600_000 ? 'not_accepted' : null;
  const b = bookingFeeOf(job);
  if (!b || b.status !== 'held' || !b.paidAt) return null;
  if (!b.engagedAt && now - new Date(b.paidAt).getTime() > ENGAGE_HOURS * 3_600_000) return 'no_reply';
  if (b.engagedAt && now - new Date(b.paidAt).getTime() > STALE_DAYS * 86_400_000) return 'stale';
  return null;
}
