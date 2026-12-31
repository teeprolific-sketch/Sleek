process.env.TZ = 'Africa/Lagos';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import type { Deps } from '../src/context';
import { createDeps } from '../src/deps';
import { sign } from '../src/jwt';
import { MockGateway } from '../src/providers/payments';
import { seed } from '../src/seed';
import { addressPoint } from '../../src/domain/arrival';
import { getJob } from '../src/repo';

export const TEST_DB = process.env.TEST_DATABASE_URL ?? 'postgres://sleek@localhost:5433/sleek_test?host=/tmp';

export interface Harness {
  app: FastifyInstance;
  deps: Deps;
  gw: MockGateway;
  clock: { t: number };
  token: (userId: string, role: 'customer' | 'artisan' | 'admin') => string;
  call: (method: string, url: string, tok?: string, body?: unknown, headers?: Record<string, string>) => Promise<{ status: number; body: any }>;
  close: () => Promise<void>;
}

export async function setup(): Promise<Harness> {
  const clock = { t: Date.now() };
  const deps = createDeps({ env: 'test', databaseUrl: TEST_DB, paymentProvider: 'mock', jwtSecret: 'test-secret-0123456789-0123456789' }, { now: () => clock.t });
  await deps.db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await deps.db.migrate();
  await seed(deps);
  const app = buildApp(deps);
  await app.ready();
  const token = (userId: string, role: 'customer' | 'artisan' | 'admin') => sign({ sub: userId, role, scope: 'user' }, deps.cfg.jwtSecret, 90 * 86_400, clock.t);
  const call: Harness['call'] = async (method, url, tok, body, headers = {}) => {
    const res = await app.inject({
      method: method as 'GET',
      url,
      headers: { ...(tok ? { authorization: `Bearer ${tok}` } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...headers },
      payload: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    });
    let parsed: unknown = res.body;
    try {
      parsed = res.json();
    } catch {
      /* not json */
    }
    return { status: res.statusCode, body: parsed };
  };
  return { app, deps, gw: deps.payments as MockGateway, clock, token, call, close: async () => { await app.close(); await deps.db.close(); } };
}

/** Next weekday (Mon–Fri) at hh:00 Lagos time, at least `minDaysAhead` days away. */
export function weekdayAt(base: number, hh: number, minDaysAhead = 2, hours = 2) {
  const d = new Date(base + minDaysAhead * 86_400_000);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  d.setHours(hh, 0, 0, 0);
  return { start: d.toISOString(), end: new Date(d.getTime() + hours * 3_600_000).toISOString() };
}

/** Customer funds escrow end-to-end through the signed webhook. */
export async function fund(h: Harness, jobId: string, customerTok: string) {
  const init = await h.call('POST', `/v1/jobs/${jobId}/escrow`, customerTok);
  if (init.status !== 200) throw new Error(`escrow init failed: ${JSON.stringify(init.body)}`);
  const wh = h.gw.completeCharge(init.body.reference);
  const res = await h.call('POST', '/v1/webhooks/paystack', undefined, wh.body, { 'x-paystack-signature': wh.signature });
  return { reference: init.body.reference as string, webhook: res };
}

export async function upload(h: Harness, tok: string, purpose: string, jobId?: string, contentType = 'image/jpeg') {
  const r = await h.call('POST', '/v1/media', tok, { purpose, contentType, jobId });
  if (r.status !== 200) throw new Error(`upload failed: ${JSON.stringify(r.body)}`);
  return r.body.mediaId as string;
}

/** The artisan passes the arrival check at the door: position at the address, a fresh selfie, the customer's door code. */
export async function checkIn(h: Harness, jobId: string, artisanTok: string) {
  const job = await getJob(h.deps, jobId);
  const p = addressPoint(job.address)?.point ?? [6.5244, 3.3792];
  const r1 = await h.call('POST', `/v1/jobs/${jobId}/arrival/check-in`, artisanTok, { lat: p[0], lng: p[1] });
  if (r1.status !== 200) throw new Error(`check-in failed: ${JSON.stringify(r1.body)}`);
  const selfie = await upload(h, artisanTok, 'arrival_selfie', jobId);
  const r2 = await h.call('POST', `/v1/jobs/${jobId}/arrival/selfie`, artisanTok, { mediaId: selfie });
  if (!r2.body.passed) throw new Error(`selfie failed: ${JSON.stringify(r2.body)}`);
  const code = (await getJob(h.deps, jobId)).arrival!.code;
  const r3 = await h.call('POST', `/v1/jobs/${jobId}/arrival/code`, artisanTok, { code });
  if (r3.status !== 200) throw new Error(`door code failed: ${JSON.stringify(r3.body)}`);
}

/** The live face check through the API (customers: needed from their 3rd booking; artisans: the first step). */
export async function faceCheck(h: Harness, tok: string) {
  const sess = await h.call('POST', '/v1/verification/liveness/session', tok, {});
  if (sess.status !== 200) throw new Error(`liveness session failed: ${JSON.stringify(sess.body)}`);
  const frames: string[] = [];
  for (let i = 0; i < 3; i++) frames.push(await upload(h, tok, 'liveness_frame'));
  const live = await h.call('POST', '/v1/verification/liveness', tok, { sessionId: sess.body.sessionId, mediaIds: frames });
  if (live.status !== 200) throw new Error(`face check failed: ${JSON.stringify(live.body)}`);
  return live.body;
}
