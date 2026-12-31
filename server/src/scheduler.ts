import type { Deps } from './context';
import { autoSuspendRepeatOffenders } from './services/admin';
import { expireRequests } from './services/agent';
import { notifyNoShowReady, releaseHeldNoShows } from './services/arrival';
import { runScheduledPayouts } from './services/features';
import { expireUnansweredFees, remindUnpaidParts } from './services/bigJobs';
import { expireUnpaid, issueRefund, runAutoRelease } from './services/jobs';
import { remindStarters } from './services/starter';

const LOCK_KEY = 7_331_001; // pg advisory lock: only one instance runs the sweep at a time

/** One sweep of all time-based rules. Safe to run on many instances concurrently. */
export async function sweep(deps: Deps) {
  const c = await deps.db.pool.connect();
  try {
    const { rows } = await c.query('SELECT pg_try_advisory_lock($1) AS ok', [LOCK_KEY]);
    if (!rows[0].ok) return { skipped: true };
    try {
      const released = await runAutoRelease(deps);
      const expired = await expireUnpaid(deps);
      await expireRequests(deps);
      // A paid booking fee with no reply from the artisan in 3 hours is refunded.
      const unanswered = await expireUnansweredFees(deps);
      for (const r of unanswered.refunds) await issueRefund(deps, r.chargeRef, r.amount, r.targetId, r.reason);
      // Paying in parts: reminders for an unpaid next part, then Sleek follows up.
      const partReminders = await remindUnpaidParts(deps);
      // Arrival check: the 30-minute wait at an unanswered door is over.
      const noShowReady = await notifyNoShowReady(deps);
      // Held no-show money: paid to the artisan once the 14-day appeal window is over.
      const noShowPaid = await releaseHeldNoShows(deps);
      const suspended = await autoSuspendRepeatOffenders(deps);
      const payouts = await runScheduledPayouts(deps);
      // After a professional's first transaction: a daily reminder to do their ID check, guarantor and team or CAC details.
      const starterReminders = await remindStarters(deps);
      return { released, expired, feeRefunds: unanswered.ids, partReminders, noShowReady, noShowPaid, suspended, payouts, starterReminders };
    } finally {
      await c.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]);
    }
  } finally {
    c.release();
  }
}

export function startScheduler(deps: Deps, everyMs = 60_000) {
  const t = setInterval(() => sweep(deps).catch((e) => console.error('[scheduler]', e)), everyMs);
  t.unref();
  return () => clearInterval(t);
}
