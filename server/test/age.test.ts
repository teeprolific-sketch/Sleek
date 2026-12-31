import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { ConsoleSms } from '../src/providers/sms';
import { faceCheck, fund, setup, upload, weekdayAt, type Harness } from './helpers';

const H = 3_600_000;
/** A date of birth that makes someone `years` old today (birthday was a month ago). */
const dobFor = (now: number, years: number) => {
  const d = new Date(now);
  d.setUTCFullYear(d.getUTCFullYear() - years);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString().slice(0, 10);
};

async function signUp(h: Harness, phone: string, body: Record<string, unknown>) {
  const otp = await h.call('POST', '/v1/auth/otp', undefined, { phone });
  const ver = await h.call('POST', '/v1/auth/verify', undefined, { phone, code: otp.body.devCode });
  return h.call('POST', '/v1/auth/register', undefined, { registrationToken: ver.body.registrationToken, city: 'Lagos', area: 'Yaba', ...body });
}

async function setDob(h: Harness, userId: string, dob: string) {
  await h.deps.db.query("UPDATE users SET data = jsonb_set(data, '{dateOfBirth}', to_jsonb($2::text)) WHERE id = $1", [userId, dob]);
}

async function adultCustomer(h: Harness, phone: string, name: string) {
  const r = await signUp(h, phone, { name, role: 'customer', dateOfBirth: '1990-05-14' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  await h.call('POST', '/v1/me/addresses', r.body.token, { label: 'Home', line1: '2 Test Close', area: 'Yaba', city: 'Lagos', state: 'Lagos' });
  // Every customer does the live face check before booking.
  await faceCheck(h, r.body.token);
  return r.body.token as string;
}

async function book(h: Harness, cust: string, window: { start: string; end: string }) {
  return h.call('POST', '/v1/jobs', cust, { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Engine light is on and car jerks.', window });
}

async function fundedJob(h: Harness, cust: string, window: { start: string; end: string }) {
  const tunde = h.token('art_tunde', 'artisan');
  const j = await book(h, cust, window);
  assert.equal(j.status, 201, JSON.stringify(j.body));
  await h.call('POST', `/v1/jobs/${j.body.id}/price-offers`, tunde, { amount: 20000 });
  await h.call('POST', `/v1/jobs/${j.body.id}/price-offers/accept`, cust);
  await fund(h, j.body.id, cust);
  return j.body.id as string;
}

describe('age rules (16+, under-18 protections, never shown to others)', () => {
  let h: Harness;
  before(async () => (h = await setup()));
  after(async () => h.close());

  it('sign-up: 16+ only, agencies 18+, under-18 customers name a parent or guardian who gets an SMS', async () => {
    const now = h.clock.t;
    const missing = await signUp(h, '08031110001', { name: 'Bola Ade', role: 'customer' });
    assert.equal(missing.status, 400, 'date of birth is required');
    const young = await signUp(h, '08031110001', { name: 'Bola Ade', role: 'customer', dateOfBirth: dobFor(now, 15) });
    assert.equal(young.status, 400);
    assert.equal(young.body.error.code, 'age');
    const agency = await signUp(h, '08031110002', { name: 'Chidi Obi', role: 'artisan', accountType: 'agency', businessName: 'Chidi Works', dateOfBirth: dobFor(now, 17) });
    assert.equal(agency.status, 400, 'agency at 17');
    const teen = await signUp(h, '08031110003', { name: 'Dayo Ola', role: 'artisan', dateOfBirth: dobFor(now, 16) });
    assert.equal(teen.status, 200, 'an individual artisan can join at 16');

    const noGuardian = await signUp(h, '08031110004', { name: 'Efe Uche', role: 'customer', dateOfBirth: dobFor(now, 17) });
    assert.equal(noGuardian.body.error.code, 'guardian_required');
    const samePhone = await signUp(h, '08031110004', { name: 'Efe Uche', role: 'customer', dateOfBirth: dobFor(now, 17), guardian: { name: 'Grace Uche', phone: '0803 111 0004' } });
    assert.equal(samePhone.body.error.code, 'guardian_invalid');
    const sms = h.deps.sms as ConsoleSms;
    const before = sms.messages.length;
    const ok = await signUp(h, '08031110004', { name: 'Efe Uche', role: 'customer', dateOfBirth: dobFor(now, 17), guardian: { name: 'Grace Uche', phone: '0803 222 0004' } });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    const told = sms.messages.slice(before);
    assert.equal(told.length, 1);
    assert.equal(told[0].phone, '2348032220004');
    assert.match(told[0].text, /parent or guardian/);
    const me = await h.call('GET', '/v1/me', ok.body.token);
    assert.equal(me.body.guardian.name, 'Grace Uche');
  });

  it('under-18 status is never shown to customers', async () => {
    // Long weekday hours on record, so it's the age rule (not his hours) that stops evening work.
    await h.deps.db.query("UPDATE users SET data = jsonb_set(data, '{workingHours}', '{\"0\":null,\"1\":{\"start\":6,\"end\":23},\"2\":{\"start\":6,\"end\":23},\"3\":{\"start\":6,\"end\":23},\"4\":{\"start\":6,\"end\":23},\"5\":{\"start\":6,\"end\":23},\"6\":null}') WHERE id = 'art_tunde'");
    await setDob(h, 'art_tunde', dobFor(h.clock.t, 17));
    const cust = await adultCustomer(h, '08031110005', 'Funmi Ake');
    const prof = await h.call('GET', '/v1/artisans/art_tunde', cust);
    assert.equal(prof.status, 200);
    assert.ok(!JSON.stringify(prof.body).includes('dateOfBirth'), 'no date of birth in the public profile');
    const late = await book(h, cust, weekdayAt(h.clock.t, 17, 2, 2)); // 5pm–7pm is fine, 6pm–8pm is not
    assert.equal(late.status, 201, JSON.stringify(late.body));
    const evening = await book(h, cust, weekdayAt(h.clock.t, 18, 3, 2)); // 6pm–8pm
    assert.equal(evening.status, 422);
    assert.equal(evening.body.error.code, 'not_bookable');
    assert.match(evening.body.error.message, /7am and 7pm/);
    assert.ok(!/18/.test(evening.body.error.message), 'the customer is never told the age');
  });

  it('more time can’t run past 7pm for an under-18 professional', async () => {
    const tunde = h.token('art_tunde', 'artisan');
    const cust = await adultCustomer(h, '08031110006', 'Gbenga Iro');
    const w = weekdayAt(h.clock.t, 16, 4, 2); // 4pm–6pm
    const id = await fundedJob(h, cust, w);
    h.clock.t = new Date(w.start).getTime() - H;
    assert.equal((await h.call('POST', `/v1/jobs/${id}/en-route`, tunde)).status, 200);
    const tooLate = await h.call('POST', `/v1/jobs/${id}/extensions`, tunde, { extraMinutes: 90, reason: 'Need a spare part' });
    assert.equal(tooLate.body.error?.code, 'outside_hours', JSON.stringify(tooLate.body));
    const ok = await h.call('POST', `/v1/jobs/${id}/extensions`, tunde, { extraMinutes: 60, reason: 'Need a spare part' });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.equal((await h.call('POST', `/v1/jobs/${id}/extensions/decision`, cust, { approve: true })).status, 200, 'finishing at 7pm is fine');
    h.clock.t = Date.now();
  });

  it('a request made before turning out to be under 18 can’t be approved past 7pm, and the customer isn’t told why', async () => {
    await setDob(h, 'art_tunde', '1990-01-01');
    const tunde = h.token('art_tunde', 'artisan');
    const cust = await adultCustomer(h, '08031110007', 'Halima Musa');
    const w = weekdayAt(h.clock.t, 16, 8, 2);
    const id = await fundedJob(h, cust, w);
    h.clock.t = new Date(w.start).getTime() - H;
    await h.call('POST', `/v1/jobs/${id}/en-route`, tunde);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/extensions`, tunde, { extraMinutes: 120, reason: 'Need a spare part' })).status, 200);
    await setDob(h, 'art_tunde', dobFor(h.clock.t, 17));
    const r = await h.call('POST', `/v1/jobs/${id}/extensions/decision`, cust, { approve: true });
    assert.equal(r.body.error?.code, 'outside_hours');
    assert.ok(!/18/.test(r.body.error.message));
    assert.equal((await h.call('POST', `/v1/jobs/${id}/extensions/decision`, cust, { approve: false })).status, 200, 'declining still works');
    h.clock.t = Date.now();
  });

  it('under 18: working hours stay in 7am–7pm, no high-risk trades, guarantor is a parent, payouts can go to them', async () => {
    const tunde = h.token('art_tunde', 'artisan');
    const hrs = await h.call('PUT', '/v1/artisan/hours/2', tunde, { hours: { start: 5, end: 22 } });
    assert.deepEqual(hrs.body[2], { start: 7, end: 19 });
    const evening = await h.call('PUT', '/v1/artisan/hours/3', tunde, { hours: { start: 20, end: 23 } });
    assert.deepEqual(evening.body[3], { start: 18, end: 19 }, 'never an empty day');

    const vid = await upload(h, tunde, 'skill_video', undefined, 'video/mp4');
    const risky = await h.call('POST', '/v1/verification/skills', tunde, { categoryId: 'electrician', mediaId: vid, durationSec: 60 });
    assert.equal(risky.body.error?.code, 'trade_not_allowed', JSON.stringify(risky.body));

    const friend = await h.call('POST', '/v1/verification/guarantor', tunde, { name: 'Kunle Ajayi', phone: '08033330001', relationship: 'Family friend', occupation: 'Teacher' });
    assert.equal(friend.body.error?.code, 'guardian_required');

    // The seeded guarantor is a former employer: paying into a guardian's account is refused.
    const notYet = await h.call('PUT', '/v1/payout-account', tunde, { accountNumber: '0123456789', bankCode: '058', bankName: 'GTBank', holder: 'guardian' });
    assert.equal(notYet.body.error?.code, 'guardian_payout_not_allowed');
    await h.deps.db.query("UPDATE users SET data = jsonb_set(data, '{guarantor,relationship}', '\"Parent or legal guardian\"') WHERE id = 'art_tunde'");
    const guardian = await h.call('PUT', '/v1/payout-account', tunde, { accountNumber: '0123456789', bankCode: '058', bankName: 'GTBank', holder: 'guardian' });
    assert.equal(guardian.status, 200, JSON.stringify(guardian.body));

    // An adult can't use the guardian option.
    await setDob(h, 'art_tunde', '1990-01-01');
    const adult = await h.call('PUT', '/v1/payout-account', tunde, { accountNumber: '0123456789', bankCode: '058', bankName: 'GTBank', holder: 'guardian' });
    assert.equal(adult.body.error?.code, 'guardian_payout_not_allowed');
  });
});
