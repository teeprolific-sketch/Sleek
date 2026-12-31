import type { Job } from './types';

/** Completed jobs the customer paid for through Sleek Protect Pay. */
export function paidCompletedJobs(customerId: string, jobs: Job[]): number {
  return jobs.filter((j) => j.customerId === customerId && (j.status === 'completed' || j.status === 'resolved') && !!j.escrow.fundedAt).length;
}

/** A family account can have up to 30 members. */
export const MAX_FAMILY_MEMBERS = 30;
