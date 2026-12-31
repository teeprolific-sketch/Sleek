import type { PoolClient } from 'pg';
import { proGateOf } from '../../../src/domain/activation';
import { CUSTOMER_FACE_CHECK, customerNeedsFaceCheck, customerStarterLeft, faceChecked, PRO_LOCKED, PRO_NOT_TAKING, SLOT_STATUSES, STARTER_JOBS, STARTER_REMIND_HOURS, starterMessage } from '../../../src/domain/starter';
import type { Artisan, Customer, Job } from '../../../src/domain/types';
import type { Deps } from '../context';
import { ruleViolation } from '../errors';
import { notify } from '../repo';

type C = PoolClient | undefined;

/**
 * The first 2 jobs (see src/domain/starter.ts): a face check is enough to
 * start; from the 3rd, customers need the face check and professionals need
 * their ID, guarantor and an approved skill.
 */
export async function slotJobs(deps: Deps, by: 'artisan_id' | 'customer_id', id: string, c?: C): Promise<Job[]> {
  const rows = await deps.db.query<{ data: Job }>(`SELECT data FROM jobs WHERE ${by} = $1 AND status = ANY($2)`, [id, [...SLOT_STATUSES]], c ?? deps.db.pool);
  return rows.map((r) => r.data);
}

/** The professional can take a new job (fully verified, or in their first 2). `self`: the professional is the one acting. */
export async function assertProCanWork(deps: Deps, a: Artisan, self: boolean, c?: C) {
  const g = proGateOf(a, await slotJobs(deps, 'artisan_id', a.id, c));
  if (g.canWork) return g;
  if (!self) throw ruleViolation(PRO_NOT_TAKING, 'not_verified');
  throw ruleViolation(faceChecked(a.identity) && a.activatedAt ? PRO_LOCKED(g.todo) : `Finish verification first: ${g.todo.join(', ').toLowerCase()}.`, 'not_verified');
}

export async function assertCustomerCanBook(deps: Deps, cu: Customer, self: boolean, c?: C) {
  if (!customerNeedsFaceCheck(cu, await slotJobs(deps, 'customer_id', cu.id, c))) return;
  throw ruleViolation(self ? CUSTOMER_FACE_CHECK : 'The customer needs to do their face check before this price can be agreed.', 'face_check_required');
}

/** After a price is agreed: where the new professional and customer stand (push). */
export async function starterNudges(deps: Deps, a: Artisan, cu: Customer, c?: C) {
  const g = proGateOf(a, await slotJobs(deps, 'artisan_id', a.id, c));
  if (!g.verified && g.todo.length) await notify(deps, a.id, g.left === 0 ? 'Finish your verification to take more jobs' : `Starter job ${g.jobsTaken} of ${STARTER_JOBS}`, starterMessage(g), '/verify', c, 'verification');
  if (!faceChecked(cu.identity)) {
    const left = customerStarterLeft(cu, await slotJobs(deps, 'customer_id', cu.id, c));
    await notify(deps, cu.id, left === 0 ? 'Face check before your next booking' : '1 booking left before your face check', left === 0 ? 'Your next booking needs a quick live face check. No ID card needed: it takes about a minute.' : 'From your 3rd booking you’ll need a quick live face check. No ID card needed.', '/verify-customer', c, 'verification');
  }
}

/** Daily reminder while a new professional is in their first 2 jobs (or finished them) without full verification. */
export async function remindStarters(deps: Deps): Promise<number> {
  const rows = await deps.db.query<{ data: Artisan }>("SELECT data FROM users WHERE role = 'artisan' AND NOT suspended AND data ? 'activatedAt'");
  const now = deps.now();
  let sent = 0;
  for (const { data: a } of rows) {
    const g = proGateOf(a, await slotJobs(deps, 'artisan_id', a.id));
    if (g.verified || !g.todo.length || g.jobsTaken === 0) continue;
    if (a.starterRemindedAt && now - new Date(a.starterRemindedAt).getTime() < STARTER_REMIND_HOURS * 3_600_000) continue;
    await deps.db.query("UPDATE users SET data = jsonb_set(data, '{starterRemindedAt}', to_jsonb($2::text)) WHERE id = $1", [a.id, new Date(now).toISOString()]);
    await notify(deps, a.id, g.left === 0 ? 'Finish your verification to take more jobs' : 'Finish your Sleek verification', starterMessage(g), '/verify', undefined, 'verification');
    sent++;
  }
  return sent;
}
