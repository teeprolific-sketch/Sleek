/**
 * Paying for a job, and paying big jobs in parts.
 *
 * - Credit: an upfront fee the artisan marked "counts towards the job" is taken
 *   off what the customer pays for the work.
 * - Pay in parts: above Sleek's limits a customer can pay in 2 or 3 parts. Each
 *   part goes into Sleek Protect Pay BEFORE its stage of work starts, so the
 *   artisan never works unpaid and the customer never pays for work not done.
 *   When the artisan finishes a stage they ask for the next part; the customer
 *   approves the stage and pays the next part, and the stage's part is released.
 *   No interest and no credit check: Sleek is not lending anything.
 */
import type { Job, PayPart, PayPlan, PlatformConfig } from './types';

export const DEFAULT_PART_PAY: NonNullable<PlatformConfig['partPay']> = { twoFrom: 150_000, threeFrom: 500_000 };
/** Share of the total per part (percent). */
export const PART_SPLITS: Record<2 | 3, number[]> = { 2: [50, 50], 3: [40, 30, 30] };
export type PartCount = 1 | 2 | 3;

/** Upfront fees the customer already paid that count towards the job price. */
export function creditFor(job: Pick<Job, 'fees'>): number {
  return (job.fees ?? []).filter((f) => f.credit && (f.status === 'held' || f.status === 'released')).reduce((t, f) => t + f.amount, 0);
}

/** What the customer pays for the work: the agreed price minus any credited fee. */
export function amountToFund(job: Pick<Job, 'fees' | 'pricePool'>): number {
  const price = job.pricePool.locked?.amount ?? 0;
  return Math.max(0, price - creditFor(job));
}

/** Which ways to pay are offered for this total. */
export function planOptions(total: number, cfg: PlatformConfig['partPay'] = DEFAULT_PART_PAY): PartCount[] {
  const c = cfg ?? DEFAULT_PART_PAY;
  const out: PartCount[] = [1];
  if (total >= c.twoFrom) out.push(2);
  if (total >= c.threeFrom) out.push(3);
  return out;
}

/** Split a total into parts (whole naira; the last part takes the remainder). */
export function splitParts(total: number, n: PartCount): number[] {
  if (n === 1) return [total];
  const pct = PART_SPLITS[n];
  const parts = pct.slice(0, -1).map((p) => Math.round((total * p) / 100));
  return [...parts, total - parts.reduce((a, b) => a + b, 0)];
}

export function makePlan(total: number, n: 2 | 3, ids: () => string, at: string): PayPlan {
  return { chosenAt: at, parts: splitParts(total, n).map((amount, i) => ({ id: ids(), n: i + 1, amount, status: 'due' as const })) };
}

export function partLabel(p: Pick<PayPart, 'n'>, count: number): string {
  if (p.n === 1) return 'To start';
  if (p.n === count) return 'To finish';
  return 'Midway';
}

/** The part currently protected (the stage being worked on). */
export const heldPart = (job: Pick<Job, 'payPlan'>) => job.payPlan?.parts.find((p) => p.status === 'held');
/** The next part still to be paid. */
export const nextDuePart = (job: Pick<Job, 'payPlan'>) => job.payPlan?.parts.find((p) => p.status === 'due');
export const partsLeft = (job: Pick<Job, 'payPlan'>) => !!nextDuePart(job);
export const paidSoFar = (job: Pick<Job, 'payPlan'>) => (job.payPlan?.parts ?? []).filter((p) => p.status === 'held' || p.status === 'released').reduce((t, p) => t + p.amount, 0);
export const planTotal = (job: Pick<Job, 'payPlan'>) => (job.payPlan?.parts ?? []).reduce((t, p) => t + p.amount, 0);

/** Artisan: finished this stage, ask for the next part. */
export function canAskNextPart(job: Pick<Job, 'status' | 'payPlan' | 'escrow'>): boolean {
  const h = heldPart(job);
  return job.status === 'in_progress' && job.escrow.state === 'held' && !!h && !h.askedAt && partsLeft(job);
}

/** Customer: approve the finished stage and pay the next part. */
export function canPayNextPart(job: Pick<Job, 'status' | 'payPlan' | 'escrow'>): boolean {
  const h = heldPart(job);
  return job.status === 'in_progress' && job.escrow.state === 'held' && !!h?.askedAt && partsLeft(job);
}

/** Work is paused: the artisan asked for the next part and it isn't paid yet. */
export const waitingForPart = (job: Pick<Job, 'status' | 'payPlan' | 'escrow'>) => canPayNextPart(job);
