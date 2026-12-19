import type { Customer, Job } from './types';

/** Customers can use Sleek with just a profile photo. After this many completed, paid jobs, Sleek offers (never forces) ID verification. */
export const VERIFY_OFFER_AFTER_JOBS = 3;

/** Completed jobs the customer paid for through Sleek Protect Pay. */
export function paidCompletedJobs(customerId: string, jobs: Job[]): number {
  return jobs.filter((j) => j.customerId === customerId && (j.status === 'completed' || j.status === 'resolved') && !!j.escrow.fundedAt).length;
}

/** The optional verification offer, or null when it doesn't apply (too few jobs, or already verified). */
export function customerVerifyOffer(me: Customer, jobs: Job[]): { jobs: number } | null {
  if (me.identity?.nin === 'passed') return null;
  const n = paidCompletedJobs(me.id, jobs);
  return n >= VERIFY_OFFER_AFTER_JOBS ? { jobs: n } : null;
}

/** A family account can have up to 30 members. */
export const MAX_FAMILY_MEMBERS = 30;
