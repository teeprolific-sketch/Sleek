import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { sweep } from '../src/scheduler';
import { faceCheck, setup, upload, weekdayAt, type Harness } from './helpers';

/** Sign up through the API. Customers get a home address. */
async function signUp(h: Harness, phone: string, name: string, role: 'customer' | 'artisan') {
  const otp = await h.call('POST', '/v1/auth/otp', undefined, { phone });
  const ver = await h.call('POST', '/v1/auth/verify', undefined, { phone, code: otp.body.devCode });
  const reg = await h.call('POST', '/v1/auth/register', undefined, { registrationToken: ver.body.registrationToken, name, role, city: 'Lagos', area: 'Yaba', dateOfBirth: '1990-05-14' });
  assert.equal(reg.status, 200, JSON.stringify(reg.body));
  if (role === 'customer') await h.call('POST', '/v1/me/addresses', reg.body.token, { label: 'Home', line1: '2 Test Close', area: 'Yaba', city: 'Lagos', state: 'Lagos' });
  return { tok: reg.body.token as string, id: reg.body.userId as string };
}

/** A request and an agreed price: that's when a job uses one of the first 2. */
async function agree(h: Harness, cust: string, pro: string, artisanId: string, categoryId: string, window: { start: string; end: string }) {
  const j = await h.call('POST', '/v1/jobs', cust, { artisanId, categoryId, description: 'Please help with this job.', window });
  if (j.status !== 201) return j;
  await h.call('POST', `/v1/jobs/${j.body.id}/price-offers`, pro, { amount: 15000 });
  return h.call('POST', `/v1/jobs/${j.body.id}/price-offers/accept`, cust);
}

describe('first 2 jobs with just a face check (server)', () => {
  let h: Harness;
  before(async () => {
    h = await setup();
  });
  after(() => h.close());

  it('customers book 2 jobs with no checks; the 3rd needs the face check (no ID card)', async () => {
    const c = await signUp(h, '08035550001', 'Ife Ade', 'customer');
    const tunde = h.token('art_tunde', 'artisan');
    for (let i = 0; i < 2; i++) {
      const r = await agree(h, c.tok, tunde, 'art_tunde', 'mechanic', weekdayAt(h.clock.t, 9 + i * 3, 3 + i, 2));
      assert.equal(r.body.status, 'price_agreed', JSON.stringify(r.body));
    }
    const third = await h.call('POST', '/v1/jobs', c.tok, { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Please help with this job.', window: weekdayAt(h.clock.t, 10, 9, 2) });
    assert.equal(third.status, 422);
    assert.equal(third.body.error.code, 'face_check_required');
    const notes = await h.call('GET', '/v1/notifications', c.tok);
    assert.ok(JSON.stringify(notes.body).includes('Face check before your next booking'), 'a push after the 2nd booking');
    await faceCheck(h, c.tok);
    const ok = await h.call('POST', '/v1/jobs', c.tok, { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Please help with this job.', window: weekdayAt(h.clock.t, 10, 9, 2) });
    assert.equal(ok.status, 201, JSON.stringify(ok.body));
  });

  it('a new artisan opens with the face check and a trade, takes 2 jobs, then must finish ID, guarantor and skills', async () => {
    const pro = await signUp(h, '08035550002', 'Sade Lawal', 'artisan');
    assert.equal((await h.call('POST', '/v1/artisan/online', pro.tok, { online: true })).status, 422, 'nothing before the face check');
    const live = await faceCheck(h, pro.tok);
    assert.equal(live.activated, false, 'the account opens once a trade is chosen too');
    const trades = await h.call('POST', '/v1/verification/trades', pro.tok, { categoryIds: ['cleaner'] });
    assert.equal(trades.body.activated, true, JSON.stringify(trades.body));
    assert.equal((await h.call('POST', '/v1/artisan/online', pro.tok, { online: true })).body.online, true, 'online for the first 2 jobs');

    const cust = await signUp(h, '08035550003', 'Uche Obi', 'customer');
    await faceCheck(h, cust.tok);
    for (let i = 0; i < 2; i++) {
      const r = await agree(h, cust.tok, pro.tok, pro.id, 'cleaner', weekdayAt(h.clock.t, 9 + i * 4, 3, 2));
      assert.equal(r.body.status, 'price_agreed', JSON.stringify(r.body));
    }
    const notes = await h.call('GET', '/v1/notifications', pro.tok);
    assert.ok(JSON.stringify(notes.body).includes('Finish your verification to take more jobs'), 'a push once the 2 starter jobs are used');

    const third = await h.call('POST', '/v1/jobs', cust.tok, { artisanId: pro.id, categoryId: 'cleaner', description: 'Please help with this job.', window: weekdayAt(h.clock.t, 10, 6, 2) });
    assert.equal(third.status, 422);
    assert.equal(third.body.error.code, 'not_verified');
    assert.equal((await h.call('POST', '/v1/artisan/online', pro.tok, { online: true })).status, 422, 'no new work after the first 2');

    // The ID is matched to the earlier face check.
    const nin = await h.call('POST', '/v1/verification/nin', pro.tok, { nin: '22345678901', name: 'Sade Lawal' });
    assert.equal(nin.status, 200, JSON.stringify(nin.body));
    assert.ok(nin.body.faceMatchScore > 0.8, JSON.stringify(nin.body));
    const me = await h.call('GET', '/v1/me', pro.tok);
    assert.equal(me.body.identity?.faceMatch ?? me.body.user?.identity?.faceMatch, 'passed');

    // Daily reminder while verification isn't finished.
    h.clock.t += 3_600_000;
    const res = await sweep(h.deps);
    assert.ok((res as { starterReminders?: number }).starterReminders! >= 1, JSON.stringify(res));
  });

  it('a skill proof needs the face check, not the ID', async () => {
    const pro = await signUp(h, '08035550004', 'Tayo Eze', 'artisan');
    const vid = await upload(h, pro.tok, 'skill_video', undefined, 'video/mp4');
    assert.equal((await h.call('POST', '/v1/verification/skills', pro.tok, { categoryId: 'cleaner', mediaId: vid, durationSec: 120 })).status, 422);
    await faceCheck(h, pro.tok);
    const vid2 = await upload(h, pro.tok, 'skill_video', undefined, 'video/mp4');
    const sk = await h.call('POST', '/v1/verification/skills', pro.tok, { categoryId: 'cleaner', mediaId: vid2, durationSec: 120 });
    assert.equal(sk.body.status, 'in_review', JSON.stringify(sk.body));
  });
});
