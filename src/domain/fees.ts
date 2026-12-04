import { defaultFeeType } from '../data/categories';
import { splitNaira, type LineType } from './money';
import { emptyPool } from './pricePool';
import type { Artisan, FeeType, Job, JobFee, TradeFees } from './types';

/**
 * Fees on a job. Sleek never sets a fixed fee: every amount is the artisan's.
 *
 * - Booking fee: optional, set by the artisan per trade. If they set one, the
 *   customer pays it after the artisan accepts the request and before the chat
 *   opens. It is the artisan's once they engage (it is not refunded just because
 *   no inspection was needed).
 * - Inspection / consultancy fee: requested by the artisan inside the chat when
 *   the problem needs it (Sleek AI suggests when). Agreed in the price pool like
 *   the job price, then paid into Sleek Protect Pay and released when the
 *   artisan marks the inspection or consultation done.
 * - Sleek keeps 20% (configurable) of every fee and every job payment.
 */

export const FEE_LABEL: Record<FeeType, string> = { booking: 'Booking fee', consultancy: 'Consultancy fee', inspection: 'Inspection fee' };
export const FEE_HELP: Record<FeeType, string> = {
  booking: 'Paid before the chat opens. It secures the artisan’s time.',
  consultancy: 'For advice, design or planning before the work is priced.',
  inspection: 'For the artisan to come and see the problem before quoting.',
};
/** A request the artisan never accepts closes after this long. */
export const ACCEPT_HOURS = 24;
/** A paid booking fee is refunded if the artisan never replies after accepting. */
export const ENGAGE_HOURS = 24;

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

export const bookingFeeOf = (job: Pick<Job, 'fees'>) => job.fees?.find((f) => f.type === 'booking');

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

/** Booking fee: released when the artisan engages (first reply after payment). Others: when marked done. */
export function feeReleasable(fee: JobFee, event: 'engaged' | 'done' | 'price_agreed'): boolean {
  if (fee.status !== 'held') return false;
  if (fee.type === 'booking') return event === 'engaged' || event === 'price_agreed';
  return event === 'done';
}

/** Requests never accepted, or paid booking fees never followed by a reply. */
export function requestExpired(job: Job, now: number): 'not_accepted' | 'no_reply' | null {
  if (job.status !== 'requested') return null;
  if (!job.acceptedAt) return now - new Date(job.createdAt).getTime() > ACCEPT_HOURS * 3_600_000 ? 'not_accepted' : null;
  const b = bookingFeeOf(job);
  if (b?.status === 'held' && b.paidAt && now - new Date(b.paidAt).getTime() > ENGAGE_HOURS * 3_600_000) return 'no_reply';
  return null;
}
