import type { PoolClient } from 'pg';
import { proGateOf } from '../../../src/domain/activation';
import { CUSTOMER_FACE_CHECK, customerNeedsFaceCheck, faceChecked, PRO_LOCKED, PRO_NOT_TAKING, SLOT_STATUSES, STARTER_REMIND_HOURS, starterMessage, todoList } from '../../../src/domain/starter';
import type { Artisan, Customer, Job } from '../../../src/domain/types';
import type { Deps } from '../context';
import { ruleViolation } from '../errors';
import { notify } from '../repo';

type C = PoolClient | undefined;

/**
 * Starting on Sleek (see src/domain/starter.ts): everyone does a live face
 * check first; customers need nothing else. Professionals also need a skill
 * approved by the Sleek team before their first job, then one transaction
 * (a job or a Sleek Services listing) before their ID, guarantor and team or
 * CAC details are due.
 */
export async function slotJobs(deps: Deps, by: 'artisan_id' | 'customer_id', id: string, c?: C): Promise<Job[]> {
  const rows = await deps.db.query<{ data: Job }>(`SELECT data FROM jobs WHERE ${by} = $1 AND status = ANY($2)`, [id, [...SLOT_STATUSES]], c ?? deps.db.pool);
  return rows.map((r) => r.data);
}

/** The professional can take a new job (fully verified, or before their first transaction). `self`: the professional is the one acting. */
export async function assertProCanWork(deps: Deps, a: Artisan, self: boolean, c?: C) {
  const g = proGateOf(a, await slotJobs(deps, 'artisan_id', a.id, c));
  if (g.canWork) return g;
  if (!self) throw ruleViolation(PRO_NOT_TAKING, 'not_verified');
  throw ruleViolation(faceChecked(a.identity) && a.activatedAt ? PRO_LOCKED(g.todo) : `Finish verification first: ${todoList(g.todo)}.`, 'not_verified');
}

/** Every customer does the live face check (no ID card) before booking. */
export function assertCustomerCanBook(cu: Customer, self: boolean) {
  if (!customerNeedsFaceCheck(cu)) return;
  throw ruleViolation(self ? CUSTOMER_FACE_CHECK : 'The customer needs to do their face check before this price can be agreed.', 'face_check_required');
}

/** After the first transaction (a price agreed): tell the professional the ID check is next (push). */
export async function starterNudges(deps: Deps, a: Artisan, c?: C) {
  const g = proGateOf(a, await slotJobs(deps, 'artisan_id', a.id, c));
  if (!g.verified && g.todo.length && g.left === 0) await notify(deps, a.id, 'Do your ID check next', starterMessage(g), '/verify', c, 'verification');
}

/** Daily reminder once a professional has done their first transaction without full verification. */
export async function remindStarters(deps: Deps): Promise<number> {
  const rows = await deps.db.query<{ data: Artisan }>("SELECT data FROM users WHERE role = 'artisan' AND NOT suspended AND data ? 'activatedAt'");
  const now = deps.now();
  let sent = 0;
  for (const { data: a } of rows) {
    const g = proGateOf(a, await slotJobs(deps, 'artisan_id', a.id));
    if (g.verified || !g.todo.length || g.left > 0) continue;
    if (a.starterRemindedAt && now - new Date(a.starterRemindedAt).getTime() < STARTER_REMIND_HOURS * 3_600_000) continue;
    await deps.db.query("UPDATE users SET data = jsonb_set(data, '{starterRemindedAt}', to_jsonb($2::text)) WHERE id = $1", [a.id, new Date(now).toISOString()]);
    await notify(deps, a.id, 'Do your ID check to keep working', starterMessage(g), '/verify', undefined, 'verification');
    sent++;
  }
  return sent;
}
