/**
 * Paying for a job, and paying big jobs in parts.
 *
 * - Credit: an upfront fee the artisan marked "counts towards the job" is taken
 *   off what the customer pays for the work.
 * - Pay in parts: on any job, even one that takes a day, the CUSTOMER chooses to
 *   pay in full or bit by bit, in 2 or 3 parts. Sleek sets no amount for this.
 *   The artisan never pays anything. Nobody can run away with the money:
 *     · each part goes into Sleek Protect Pay BEFORE its stage of work starts,
 *       so the artisan never works unpaid;
 *     · a part only reaches the artisan when the customer approves that stage,
 *       so the customer never pays for work not done;
 *     · work pauses until the next part is protected; the artisan keeps every
 *       part already released for finished stages;
 *     · a customer who leaves a part unpaid gets reminders, can't book anything
 *       new until it's settled, and Sleek follows up (see partFollowUp);
 *     · an artisan who stops working can be reported: the protected part comes
 *       back to the customer through a dispute.
 *   No interest and no credit check: Sleek is not lending anything.
 */
import type { Job, PayPart, PayPlan } from './types';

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

/** Ways to pay: in full, or in 2 or 3 parts, on any job. */
export function planOptions(_job?: Pick<Job, 'days'>): PartCount[] {
  return [1, 2, 3];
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

/** Where a part sits in the work: "To start", "Midway", "To finish". */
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

/** Reminders for an unpaid next part (days after the stage was finished). */
export const PART_REMIND_DAYS = [1, 3] as const;
/** From this many days unpaid, the customer can't book anything new until it's settled. */
export const PART_BLOCK_DAYS = 3;
/** From this many days unpaid, Sleek follows up with the customer and the artisan. */
export const PART_FOLLOWUP_DAYS = 7;

/** Whole days the next part has been waiting since the artisan finished the stage (null when nothing is waiting). */
export function partWaitingDays(job: Pick<Job, 'status' | 'payPlan' | 'escrow'>, now: number): number | null {
  if (!waitingForPart(job)) return null;
  const h = heldPart(job)!;
  return Math.floor((now - new Date(h.askedAt!).getTime()) / 86_400_000);
}

/** What should happen now about an unpaid part: a reminder, Sleek following up, or nothing. */
export function partFollowUp(job: Pick<Job, 'status' | 'payPlan' | 'escrow'>, now: number): { step: 'remind' | 'followup'; n: number; days: number } | null {
  const d = partWaitingDays(job, now);
  if (d === null) return null;
  const h = heldPart(job)!;
  const done = h.reminders ?? 0;
  const steps = [...PART_REMIND_DAYS, PART_FOLLOWUP_DAYS];
  if (done >= steps.length || d < steps[done]) return null;
  return { step: done < PART_REMIND_DAYS.length ? 'remind' : 'followup', n: done + 1, days: d };
}

/** Does this customer owe a part long enough that new bookings wait? Returns the job, or null. */
export function owedPart<J extends Pick<Job, 'status' | 'payPlan' | 'escrow' | 'customerId'>>(jobs: J[], customerId: string, now: number): J | null {
  return jobs.find((j) => j.customerId === customerId && (partWaitingDays(j, now) ?? -1) >= PART_BLOCK_DAYS) ?? null;
}
