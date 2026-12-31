import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { expireUnansweredFees, remindUnpaidParts } from '../src/services/bigJobs';
import { fund, setup, upload, weekdayAt, type Harness, checkIn, faceCheck } from './helpers';

const DAY = 86_400_000;

async function register(h: Harness, phone: string, name: string) {
  const otp = await h.call('POST', '/v1/auth/otp', undefined, { phone });
  const ver = await h.call('POST', '/v1/auth/verify', undefined, { phone, code: otp.body.devCode });
  const reg = await h.call('POST', '/v1/auth/register', undefined, { registrationToken: ver.body.registrationToken, name, role: 'customer', city: 'Lagos', area: 'Yaba', dateOfBirth: '1990-05-14' });
  assert.equal(reg.status, 200, JSON.stringify(reg.body));
  await h.call('POST', '/v1/me/addresses', reg.body.token, { label: 'Home', line1: '2 Test Close', area: 'Yaba', city: 'Lagos', state: 'Lagos' });
  await faceCheck(h, reg.body.token); // these tests book more than 2 jobs
  return reg.body.token as string;
}

/** Pay a charge (fee, escrow or part) through the signed webhook. */
async function webhook(h: Harness, reference: string) {
  const wh = h.gw.completeCharge(reference);
  const r = await h.call('POST', '/v1/webhooks/paystack', undefined, wh.body, { 'x-paystack-signature': wh.signature });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.outcome as string;
}

async function agree(h: Harness, jobId: string, cust: string, art: string, amount: number) {
  assert.equal((await h.call('POST', `/v1/jobs/${jobId}/price-offers`, art, { amount })).status, 200);
  const acc = await h.call('POST', `/v1/jobs/${jobId}/price-offers/accept`, cust);
  assert.equal(acc.body.status, 'price_agreed', JSON.stringify(acc.body));
  return acc.body;
}

describe('Fees before work, jobs over several days, paying in parts (server)', () => {
  let h: Harness;
  let cust: string;
  let tunde: string;
  let admin: string;

  before(async () => {
    h = await setup();
    cust = await register(h, '08072223333', 'Kemi Bello');
    tunde = h.token('art_tunde', 'artisan');
    admin = h.token('adm_sleek', 'admin');
  });
  after(() => h.close());

  it('artisans set fees per kind of request, within Sleek’s limits, for verified trades only', async () => {
    const over = await h.call('PUT', '/v1/artisan/fees/mechanic', tunde, { byKind: { repair: { type: 'inspection', amount: 60_000 } } });
    assert.equal(over.status, 422, 'above the ₦50,000 inspection limit');
    const other = await h.call('PUT', '/v1/artisan/fees/plumber', tunde, { byKind: { repair: { type: 'inspection', amount: 5_000 } } });
    assert.equal(other.status, 422, 'not verified as a plumber');
    assert.equal((await h.call('PUT', '/v1/artisan/fees/mechanic', cust, { byKind: {} })).status, 403);
    const ok = await h.call('PUT', '/v1/artisan/fees/mechanic', tunde, { byKind: { repair: { type: 'inspection', amount: 5_000, credit: true }, install: { type: 'booking', amount: 2_000 }, advice: { type: 'none', amount: 0 } } });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.deepEqual(ok.body.byKind.repair, { type: 'inspection', amount: 5_000, credit: true });
  });

  it('admins change the limits with a reason; artisans and customers can’t', async () => {
    assert.equal((await h.call('GET', '/v1/admin/config/big-jobs', tunde)).status, 403);
    const cur = await h.call('GET', '/v1/admin/config/big-jobs', admin);
    assert.equal(cur.body.feeCaps.inspection, 50_000);
    assert.equal(cur.body.partPay, undefined, 'Sleek sets no amounts for paying in parts');
    assert.equal((await h.call('PUT', '/v1/admin/config/big-jobs', admin, { feeCaps: { inspection: 100 }, reason: 'test' })).status, 400, 'limits of at least ₦500');
    const up = await h.call('PUT', '/v1/admin/config/big-jobs', admin, { feeCaps: { inspection: 40_000 }, reason: 'Keep inspections affordable' });
    assert.equal(up.status, 200, JSON.stringify(up.body));
    assert.equal(up.body.feeCaps.inspection, 40_000);
    assert.equal(up.body.feeCaps.booking, 10_000, 'other limits unchanged');
    assert.equal((await h.call('PUT', '/v1/artisan/fees/mechanic', tunde, { byKind: { repair: { type: 'inspection', amount: 45_000 } } })).status, 422, 'new limit applies');
  });

  it('a booking fee: chat waits for accept and payment; refunded in full if the artisan declines', async () => {
    const j = await h.call('POST', '/v1/jobs', cust, { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Fit a new car stereo and speakers.', window: weekdayAt(h.clock.t, 10, 3), requestKind: 'install' });
    assert.equal(j.status, 201, JSON.stringify(j.body));
    const fee = j.body.fees.find((f: any) => f.upfront);
    assert.equal(fee.type, 'booking');
    assert.equal(fee.amount, 2_000);
    const locked = await h.call('POST', `/v1/jobs/${j.body.id}/messages`, cust, { text: 'Hello, are you free?' });
    assert.equal(locked.body.error.code, 'chat_locked');
    assert.equal((await h.call('POST', `/v1/jobs/${j.body.id}/fees/${fee.id}/pay`, cust)).body.error.code, 'not_accepted');
    assert.equal((await h.call('POST', `/v1/jobs/${j.body.id}/accept`, tunde)).status, 200);
    const pay = await h.call('POST', `/v1/jobs/${j.body.id}/fees/${fee.id}/pay`, cust);
    assert.equal(pay.body.amount, 2_000);
    assert.equal(await webhook(h, pay.body.reference), 'fee_paid');
    assert.equal((await h.call('POST', `/v1/jobs/${j.body.id}/messages`, cust, { text: 'Hello, are you free?' })).status, 201, 'chat open');
    const refundsBefore = h.gw.refunds.length;
    assert.equal((await h.call('POST', `/v1/jobs/${j.body.id}/decline`, tunde, { reason: 'Fully booked that week' })).status, 200);
    assert.equal(h.gw.refunds.length, refundsBefore + 1, 'fee refunded');
    assert.equal(h.gw.refunds.at(-1)!.amount, 2_000);
  });

  it('the customer cancels before the artisan replies: all of the fee comes back', async () => {
    const j = await h.call('POST', '/v1/jobs', cust, { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Install a dashcam in my car.', window: weekdayAt(h.clock.t, 11, 3), requestKind: 'install' });
    const fee = j.body.fees.find((f: any) => f.upfront);
    await h.call('POST', `/v1/jobs/${j.body.id}/accept`, tunde);
    await webhook(h, (await h.call('POST', `/v1/jobs/${j.body.id}/fees/${fee.id}/pay`, cust)).body.reference);
    h.clock.t += 2 * 3_600_000;
    const refundsBefore = h.gw.refunds.length;
    assert.equal((await h.call('POST', `/v1/jobs/${j.body.id}/cancel`, cust, { reason: 'My brother fixed it' })).status, 200);
    h.clock.t -= 2 * 3_600_000;
    assert.equal(h.gw.refunds.length, refundsBefore + 1);
    assert.equal(h.gw.refunds.at(-1)!.amount, 2_000, 'full refund');
    const f2 = (await h.call('GET', `/v1/jobs/${j.body.id}`, tunde)).body.fees.find((x: any) => x.id === fee.id);
    assert.equal(f2.keptByArtisan, undefined);
  });

  it('once the artisan replied, a customer who cancels gets half back, even within 3 hours', async () => {
    const j = await h.call('POST', '/v1/jobs', cust, { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Install a reverse camera on my car.', window: weekdayAt(h.clock.t, 15, 3), requestKind: 'install' });
    const fee = j.body.fees.find((f: any) => f.upfront);
    await h.call('POST', `/v1/jobs/${j.body.id}/accept`, tunde);
    await webhook(h, (await h.call('POST', `/v1/jobs/${j.body.id}/fees/${fee.id}/pay`, cust)).body.reference);
    assert.equal((await h.call('POST', `/v1/jobs/${j.body.id}/messages`, tunde, { text: 'Yes, I can do Thursday.' })).status, 201);
    const f1 = (await h.call('GET', `/v1/jobs/${j.body.id}`, tunde)).body.fees.find((x: any) => x.id === fee.id);
    assert.equal(f1.status, 'held');
    assert.ok(f1.engagedAt, 'the 3-hour clock stops');
    h.clock.t += 30 * 60_000;
    const refundsBefore = h.gw.refunds.length;
    assert.equal((await h.call('POST', `/v1/jobs/${j.body.id}/cancel`, cust, { reason: 'Found my old camera' })).status, 200);
    h.clock.t -= 30 * 60_000;
    assert.equal(h.gw.refunds.length, refundsBefore + 1);
    assert.equal(h.gw.refunds.at(-1)!.amount, 1_000, 'half back');
    const f2 = (await h.call('GET', `/v1/jobs/${j.body.id}`, tunde)).body.fees.find((x: any) => x.id === fee.id);
    assert.equal(f2.keptByArtisan, 1_000);
    assert.equal(f2.toArtisan + f2.commission, 1_000);
    const led = await h.deps.db.query<{ type: string }>("SELECT type FROM ledger WHERE job_id = $1 AND type = 'fee_release'", [j.body.id]);
    assert.equal(led.length, 1);
  });

  it('no reply within 3 hours of paying: the request closes and the fee comes back in full', async () => {
    const j = await h.call('POST', '/v1/jobs', cust, { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Install new headlights on my car.', window: weekdayAt(h.clock.t, 12, 4), requestKind: 'install' });
    const fee = j.body.fees.find((f: any) => f.upfront);
    await h.call('POST', `/v1/jobs/${j.body.id}/accept`, tunde);
    await webhook(h, (await h.call('POST', `/v1/jobs/${j.body.id}/fees/${fee.id}/pay`, cust)).body.reference);
    assert.deepEqual((await expireUnansweredFees(h.deps)).ids, [], 'not yet');
    h.clock.t += 3 * 3_600_000 + 60_000;
    const r = await expireUnansweredFees(h.deps);
    assert.deepEqual(r.ids, [j.body.id]);
    assert.equal(r.refunds[0].amount, 2_000);
    h.clock.t -= 3 * 3_600_000 + 60_000;
  });

  it('a big job over several days, inspection credited, paid in 3 parts stage by stage', async () => {
    const window = weekdayAt(h.clock.t + 10 * DAY, 9, 0, 8);
    const j = await h.call('POST', '/v1/jobs', cust, { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Full engine rebuild and gearbox repair.', window, requestKind: 'repair', days: 3 });
    assert.equal(j.status, 201, JSON.stringify(j.body));
    const jobId = j.body.id;
    assert.equal(j.body.days, 3);
    assert.ok(new Date(j.body.window.end).getTime() - new Date(j.body.window.start).getTime() > 2 * DAY, 'window spans the working days');
    const fee = j.body.fees.find((f: any) => f.upfront);
    assert.equal(fee.type, 'inspection');

    await h.call('POST', `/v1/jobs/${jobId}/accept`, tunde);
    await webhook(h, (await h.call('POST', `/v1/jobs/${jobId}/fees/${fee.id}/pay`, cust)).body.reference);
    assert.equal((await h.call('PUT', `/v1/jobs/${jobId}/days`, tunde, { days: 366 })).status, 400);
    assert.equal((await h.call('PUT', `/v1/jobs/${jobId}/days`, cust, { days: 4 })).status, 403);
    const four = await h.call('PUT', `/v1/jobs/${jobId}/days`, tunde, { days: 4 });
    assert.equal(four.status, 200, JSON.stringify(four.body));
    assert.equal(four.body.days, 4);

    await agree(h, jobId, cust, tunde, 605_000);
    const job1 = await h.call('GET', `/v1/jobs/${jobId}`, cust);
    assert.equal(job1.body.fees.find((f: any) => f.id === fee.id).status, 'released', 'inspection done once the price is agreed');

    // Credit: ₦605,000 − ₦5,000 inspection = ₦600,000 to fund, in 3 parts (40/30/30).
    const init = await h.call('POST', `/v1/jobs/${jobId}/escrow`, cust, { parts: 3 });
    assert.equal(init.status, 200, JSON.stringify(init.body));
    assert.equal(init.body.total, 600_000);
    assert.equal(init.body.amount, 240_000);
    assert.equal(await webhook(h, init.body.reference), 'funded');
    let job = (await h.call('GET', `/v1/jobs/${jobId}`, cust)).body;
    assert.deepEqual(job.payPlan.parts.map((p: any) => [p.amount, p.status]), [[240_000, 'held'], [180_000, 'due'], [180_000, 'due']]);
    assert.equal(job.escrow.amount, 240_000);

    // Once paid, every working day is blocked on the artisan's calendar.
    const day3 = new Date(job.window.start).getTime() + 2 * DAY;
    const clash = await h.call('POST', '/v1/jobs', cust, { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Oil change on the second car.', window: { start: new Date(day3).toISOString(), end: new Date(day3 + 2 * 3_600_000).toISOString() } });
    assert.equal(clash.status, 422, JSON.stringify(clash.body));

    // Day 1: start, post one update a day.
    h.clock.t = new Date(job.window.start).getTime();
    await checkIn(h, jobId, tunde);
    assert.equal((await h.call('POST', `/v1/jobs/${jobId}/start`, tunde)).body.status, 'in_progress');
    const photo = await upload(h, tunde, 'proof_of_work', jobId);
    const u1 = await h.call('POST', `/v1/jobs/${jobId}/day-updates`, tunde, { note: 'Engine out and stripped down.', mediaId: photo });
    assert.equal(u1.status, 201, JSON.stringify(u1.body));
    assert.equal(u1.body.day, 1);
    assert.equal((await h.call('POST', `/v1/jobs/${jobId}/day-updates`, tunde, { note: 'Another one today' })).status, 422, 'one update a day');

    // Proof can't be sent while parts are still due.
    const early = await upload(h, tunde, 'proof_of_work', jobId);
    assert.equal((await h.call('POST', `/v1/jobs/${jobId}/proof`, tunde, { mediaIds: [early] })).status, 422);

    // Stage 1 done → ask → customer pays part 2 → part 1 released.
    assert.equal((await h.call('POST', `/v1/jobs/${jobId}/parts/pay`, cust)).status, 422, 'nothing asked yet');
    assert.equal((await h.call('POST', `/v1/jobs/${jobId}/parts/ask`, tunde, { note: 'Engine stripped, parts ordered.' })).status, 200);
    assert.equal((await h.call('POST', `/v1/jobs/${jobId}/parts/ask`, tunde)).status, 422, 'asked once');
    h.clock.t += DAY;
    assert.equal((await h.call('POST', `/v1/jobs/${jobId}/day-updates`, tunde, { note: 'Waiting on parts, cleaned the block.' })).body.day, 2);
    const p2 = await h.call('POST', `/v1/jobs/${jobId}/parts/pay`, cust);
    assert.equal(p2.body.amount, 180_000);
    assert.equal(p2.body.part, 2);
    assert.equal(await webhook(h, p2.body.reference), 'part_paid');
    job = (await h.call('GET', `/v1/jobs/${jobId}`, cust)).body;
    assert.deepEqual(job.payPlan.parts.map((p: any) => p.status), ['released', 'held', 'due']);
    assert.equal(job.escrow.amount, 180_000);
    const rel1 = job.payPlan.parts[0];
    assert.equal(rel1.toArtisan + rel1.commission, 240_000);

    // Stage 2 → part 3. Left unpaid: reminders on day 1 and 3, new bookings wait from day 3, Sleek follows up on day 7.
    await h.call('POST', `/v1/jobs/${jobId}/parts/ask`, tunde);
    const askedAt = h.clock.t;
    assert.deepEqual(await remindUnpaidParts(h.deps), [], 'no reminder on the same day');
    h.clock.t = askedAt + DAY + 60_000;
    assert.deepEqual(await remindUnpaidParts(h.deps), [jobId]);
    assert.deepEqual(await remindUnpaidParts(h.deps), [], 'one reminder per step');
    const okBooking = { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Check my brakes next month.', window: weekdayAt(h.clock.t + 40 * DAY, 10, 2) };
    h.clock.t = askedAt + 3 * DAY + 60_000;
    assert.deepEqual(await remindUnpaidParts(h.deps), [jobId]);
    const blocked = await h.call('POST', '/v1/jobs', cust, okBooking);
    assert.equal(blocked.body.error?.code, 'part_owed', JSON.stringify(blocked.body));
    h.clock.t = askedAt + 7 * DAY + 60_000;
    assert.deepEqual(await remindUnpaidParts(h.deps), [jobId]);
    job = (await h.call('GET', `/v1/jobs/${jobId}`, cust)).body;
    assert.equal(job.payPlan.parts[1].reminders, 3);
    assert.equal(job.payPlan.parts[1].status, 'held', 'the finished stage stays protected');
    assert.ok(job.timeline.some((t: any) => /Sleek following up/.test(t.label)));
    const p3 = await h.call('POST', `/v1/jobs/${jobId}/parts/pay`, cust);
    assert.equal(await webhook(h, p3.body.reference), 'part_paid');
    assert.equal(await webhook(h, p3.body.reference), 'already_success', 'idempotent');
    assert.equal((await h.call('POST', `/v1/jobs/${jobId}/parts/ask`, tunde)).status, 422, 'no parts left to ask for');

    // Last stage: proof and approval release the final part.
    const proof = await upload(h, tunde, 'proof_of_work', jobId);
    assert.equal((await h.call('POST', `/v1/jobs/${jobId}/proof`, tunde, { mediaIds: [proof], note: 'Engine rebuilt and running.' })).body.status, 'proof_submitted');
    const done = await h.call('POST', `/v1/jobs/${jobId}/approve`, cust);
    assert.equal(done.body.status, 'completed', JSON.stringify(done.body));
    assert.deepEqual(done.body.payPlan.parts.map((p: any) => p.status), ['released', 'released', 'released']);
    assert.equal(done.body.escrow.releasedToArtisan + done.body.escrow.commission, 180_000, 'the final release is the last part only');
    const paidOut = done.body.payPlan.parts.reduce((t: number, p: any) => t + p.toArtisan + p.commission, 0);
    assert.equal(paidOut, 600_000, 'every naira of the plan is accounted for');

    const led = await h.deps.db.query<{ type: string; part_no: number }>('SELECT type, part_no FROM ledger WHERE job_id = $1 ORDER BY type, part_no', [jobId]);
    assert.deepEqual(led.map((r) => `${r.type}:${r.part_no}`), ['escrow_release:0', 'fee_release:0', 'part_release:1', 'part_release:2']);
    const msgs = await h.call('GET', `/v1/jobs/${jobId}/messages`, cust);
    const text = JSON.stringify(msgs.body);
    assert.ok(!/commission|20%/i.test(text), 'customers never see Sleek’s commission');
    assert.ok(!/Sleek holds/i.test(text));
  });

  it('a one-day job can be paid in parts too', async () => {
    const window = weekdayAt(h.clock.t, 11, 2);
    const j = await h.call('POST', '/v1/jobs', cust, { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Diagnose a strange noise from the engine bay.', window, requestKind: 'advice' });
    assert.equal(j.status, 201, JSON.stringify(j.body));
    assert.equal((j.body.fees ?? []).filter((f: any) => f.upfront).length, 0, '“advice” has no fee');
    await agree(h, j.body.id, cust, tunde, 3_000_000);
    const two = await h.call('POST', `/v1/jobs/${j.body.id}/escrow`, cust, { parts: 2 });
    assert.equal(two.status, 200, JSON.stringify(two.body));
    assert.equal(two.body.amount, 1_500_000, 'half to start');
    assert.equal(await webhook(h, two.body.reference), 'funded');
    const job = (await h.call('GET', `/v1/jobs/${j.body.id}`, cust)).body;
    assert.deepEqual(job.payPlan.parts.map((p: any) => [p.amount, p.status]), [[1_500_000, 'held'], [1_500_000, 'due']]);
  });
});
