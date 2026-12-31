import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { addressPoint } from '../../src/domain/arrival';
import type { ConsoleSms } from '../src/providers/sms';
import { getJob } from '../src/repo';
import { sweep } from '../src/scheduler';
import { customerMustPayInFull } from '../src/services/arrival';
import { fund, setup, upload, weekdayAt, type Harness, faceCheck } from './helpers';

const MIN = 60_000;

async function register(h: Harness, phone: string, name: string) {
  const otp = await h.call('POST', '/v1/auth/otp', undefined, { phone });
  const ver = await h.call('POST', '/v1/auth/verify', undefined, { phone, code: otp.body.devCode });
  const reg = await h.call('POST', '/v1/auth/register', undefined, { registrationToken: ver.body.registrationToken, name, role: 'customer', city: 'Lagos', area: 'Yaba', dateOfBirth: '1990-05-14' });
  assert.equal(reg.status, 200, JSON.stringify(reg.body));
  await h.call('POST', '/v1/me/addresses', reg.body.token, { label: 'Home', line1: '2 Test Close', area: 'Yaba', city: 'Lagos', state: 'Lagos' });
  await faceCheck(h, reg.body.token); // these tests book more than 2 jobs
  return reg.body.token as string;
}

async function webhook(h: Harness, reference: string) {
  const wh = h.gw.completeCharge(reference);
  const r = await h.call('POST', '/v1/webhooks/paystack', undefined, wh.body, { 'x-paystack-signature': wh.signature });
  assert.equal(r.status, 200, JSON.stringify(r.body));
}

describe('Arrival check, no-shows and appeals (server)', () => {
  let h: Harness;
  let cust: string;
  let tunde: string;
  let admin: string;
  let hour = 9;

  /** A job with a ₦2,000 booking fee, paid; price agreed; funded. Clock set to 30 minutes before the start. */
  async function fundedJob(price = 20_000, meet?: { meet: string; contact?: { name: string; phone: string } }) {
    const window = weekdayAt(h.clock.t, hour++, 3);
    const j = await h.call('POST', '/v1/jobs', cust, { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Fit a new car stereo and speakers.', window, requestKind: 'install' });
    assert.equal(j.status, 201, JSON.stringify(j.body));
    const id = j.body.id as string;
    const fee = j.body.fees.find((f: any) => f.upfront);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/accept`, tunde)).status, 200);
    await webhook(h, (await h.call('POST', `/v1/jobs/${id}/fees/${fee.id}/pay`, cust)).body.reference);
    await h.call('POST', `/v1/jobs/${id}/price-offers`, tunde, { amount: price });
    assert.equal((await h.call('POST', `/v1/jobs/${id}/price-offers/accept`, cust)).body.status, 'price_agreed');
    if (meet) assert.equal((await h.call('PUT', `/v1/jobs/${id}/arrival/meet`, cust, meet)).status, 200);
    await fund(h, id, cust);
    h.clock.t = new Date(window.start).getTime() - 30 * MIN;
    return id;
  }
  const at = async (id: string) => {
    const p = addressPoint((await getJob(h.deps, id)).address)!.point;
    return { lat: p[0], lng: p[1] };
  };
  const selfie = async (id: string) => h.call('POST', `/v1/jobs/${id}/arrival/selfie`, tunde, { mediaId: await upload(h, tunde, 'arrival_selfie', id) });
  const code = async (id: string) => (await getJob(h.deps, id)).arrival!.code;
  const sms = () => (h.deps.sms as ConsoleSms).messages;

  before(async () => {
    h = await setup();
    cust = await register(h, '08032220001', 'Kemi Bello');
    tunde = h.token('art_tunde', 'artisan');
    admin = h.token('adm_sleek', 'admin');
    const ok = await h.call('PUT', '/v1/artisan/fees/mechanic', tunde, { byKind: { install: { type: 'booking', amount: 2_000 } } });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
  });
  after(() => h.close());

  it('keeps the door code from the artisan; texts it to the person meeting them; checks location, selfie and code', async () => {
    const id = await fundedJob(20_000, { meet: 'someone', contact: { name: 'Mama Ngozi', phone: '08031234567' } });
    const c = await code(id);
    assert.match(c, /^\d{4}$/);
    assert.ok(sms().some((m) => m.phone === '08031234567' && m.text.includes(c)), 'door code sent by SMS');
    // The artisan never sees the code or the full phone number; the customer does.
    const asArtisan = (await h.call('GET', `/v1/jobs/${id}`, tunde)).body;
    assert.equal(asArtisan.arrival.code, '');
    assert.equal(asArtisan.arrival.contact.phone, '•••• 4567');
    assert.ok(!JSON.stringify(asArtisan).includes(`"${c}"`));
    const list = (await h.call('GET', '/v1/jobs', tunde)).body;
    assert.ok(!JSON.stringify(list).includes(`"code":"${c}"`), 'not in the job list either');
    assert.equal((await h.call('GET', `/v1/jobs/${id}`, cust)).body.arrival.code, c);
    // The customer can't send the code in chat: it's given at the door, once the face matches.
    const spaced = c.split('').join(' ');
    assert.equal((await h.call('POST', `/v1/jobs/${id}/messages`, cust, { text: `Code is ${spaced}` })).body.error.code, 'door_code_in_chat');
    assert.equal((await h.call('POST', `/v1/jobs/${id}/messages`, cust, { text: 'See you at the gate.' })).status, 201);
    const chat = (await h.call('GET', `/v1/jobs/${id}/messages`, tunde)).body;
    assert.ok(!JSON.stringify(chat).includes(c), 'never in chat');
    // Resending works, but not twice in a minute (SMS costs money).
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/resend-code`, cust)).status, 200);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/resend-code`, cust)).status, 429);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/resend-code`, tunde)).status, 403);

    assert.equal((await h.call('POST', `/v1/jobs/${id}/start`, tunde)).body.error.code, 'arrival_required');
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/check-in`, tunde, { lat: 9.0765, lng: 7.3986 })).body.error.code, 'too_far', 'Abuja is not Yaba');
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/check-in`, tunde, { ...(await at(id)), mocked: true })).body.error.code, 'mock_location');
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/code`, tunde, { code: c })).body.error.code, 'arrival_stage', 'check in first');
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/check-in`, tunde, await at(id))).status, 200);
    assert.ok(sms().some((m) => m.phone === '08031234567' && m.text.includes('is at the door')));
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/code`, tunde, { code: c })).body.error.code, 'arrival_stage', 'selfie first');
    // An old selfie can't be replayed.
    const old = await upload(h, tunde, 'arrival_selfie', id);
    h.clock.t += 11 * MIN;
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/selfie`, tunde, { mediaId: old })).body.error.code, 'selfie_stale');
    // A customer can't upload an arrival selfie.
    assert.equal((await h.call('POST', '/v1/media', cust, { purpose: 'arrival_selfie', contentType: 'image/jpeg', jobId: id })).status, 403);
    assert.equal((await selfie(id)).body.passed, true);
    const wrong = c === '9999' ? '8888' : '9999';
    for (const left of [3, 2, 1]) {
      const r = await h.call('POST', `/v1/jobs/${id}/arrival/code`, tunde, { code: wrong });
      assert.equal(r.body.error.code, 'wrong_code');
      assert.equal(r.body.error.details.triesLeft, left);
    }
    assert.equal((await getJob(h.deps, id)).arrival!.wrongCodes, 3, 'wrong tries are saved');
    assert.ok((await h.call('POST', `/v1/jobs/${id}/arrival/code`, tunde, { code: c })).body.arrival.clearedAt);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/start`, tunde)).body.status, 'in_progress');
  });

  it('a face that fails twice, or 4 wrong codes, blocks the start and alerts support; support resets or lets them start', async () => {
    const id = await fundedJob();
    await h.call('POST', `/v1/jobs/${id}/arrival/check-in`, tunde, await at(id));
    const real = h.deps.identity.faceMatch.bind(h.deps.identity);
    h.deps.identity.faceMatch = async () => ({ score: 0.31 });
    try {
      const r1 = await selfie(id);
      assert.equal(r1.body.passed, false);
      assert.equal(r1.body.triesLeft, 1);
      await selfie(id);
    } finally {
      h.deps.identity.faceMatch = real;
    }
    const locked = await getJob(h.deps, id);
    assert.equal(locked.arrival!.lockReason, 'face');
    const alert = await h.deps.db.one<{ status: string; data: any }>('SELECT status, data FROM safety_alerts WHERE id = $1', [locked.arrival!.alertId]);
    assert.equal(alert!.data.kind, 'arrival_check');
    assert.equal(alert!.status, 'open');
    const adminNotes = await h.deps.db.query<{ title: string }>("SELECT data->>'title' AS title FROM notifications WHERE user_id = 'adm_sleek'");
    assert.ok(adminNotes.some((n) => n.title === '🚨 Arrival check failed'), 'support alerted at once');
    assert.equal((await h.call('POST', `/v1/jobs/${id}/start`, tunde)).body.error.code, 'arrival_required');
    assert.equal((await selfie(id)).body.error.code, 'arrival_stage');

    // Support resets it: a new code, and the selfie must be taken again.
    assert.equal((await h.call('POST', `/v1/admin/jobs/${id}/arrival`, tunde, { action: 'new_code', note: 'Called both sides' })).status, 403);
    const oldCode = locked.arrival!.code;
    const reset = await h.call('POST', `/v1/admin/jobs/${id}/arrival`, admin, { action: 'new_code', note: 'Called both, bad light at the door' });
    assert.equal(reset.status, 200, JSON.stringify(reset.body));
    assert.equal(reset.body.arrival.selfie, undefined);
    assert.equal(reset.body.arrival.lockedAt, undefined);
    assert.notEqual(reset.body.arrival.code, oldCode);
    assert.equal((await h.deps.db.one<{ status: string }>('SELECT status FROM safety_alerts WHERE id = $1', [locked.arrival!.alertId]))!.status, 'resolved');
    assert.equal((await selfie(id)).body.passed, true);
    const c = await code(id);
    const wrong = c === '9999' ? '8888' : '9999';
    for (let i = 0; i < 3; i++) await h.call('POST', `/v1/jobs/${id}/arrival/code`, tunde, { code: wrong });
    const fourth = await h.call('POST', `/v1/jobs/${id}/arrival/code`, tunde, { code: wrong });
    assert.equal(fourth.body.error.code, 'arrival_locked');
    assert.equal((await getJob(h.deps, id)).arrival!.lockReason, 'codes');
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/code`, tunde, { code: c })).body.error.code, 'arrival_locked', 'even the right code waits for support');
    const go = await h.call('POST', `/v1/admin/jobs/${id}/arrival`, admin, { action: 'let_start', note: 'Customer confirmed on the phone' });
    assert.equal(go.body.arrival.clearedBy, 'support');
    assert.equal((await h.call('POST', `/v1/jobs/${id}/start`, tunde)).body.status, 'in_progress');
  });

  it('nobody home: the customer lets them start from their phone, or says it’s not them', async () => {
    const id = await fundedJob(20_000, { meet: 'remote' });
    await h.call('POST', `/v1/jobs/${id}/arrival/check-in`, tunde, await at(id));
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/confirm`, cust, { itsThem: true })).body.error.code, 'arrival_stage', 'face check first');
    await selfie(id);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/code`, tunde, { code: await code(id) })).body.error.code, 'arrival_stage', 'no code on a remote start');
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/confirm`, tunde, { itsThem: true })).status, 403);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/confirm`, cust, { itsThem: true })).body.arrival.clearedBy, 'customer');

    const id2 = await fundedJob(20_000, { meet: 'remote' });
    await h.call('POST', `/v1/jobs/${id2}/arrival/check-in`, tunde, await at(id2));
    await selfie(id2);
    const no = await h.call('POST', `/v1/jobs/${id2}/arrival/confirm`, cust, { itsThem: false });
    assert.equal(no.body.arrival.lockReason, 'not_them');
    // A change of who meets them is refused once the artisan is at the door.
    assert.equal((await h.call('PUT', `/v1/jobs/${id2}/arrival/meet`, cust, { meet: 'me' })).body.error.code, 'arrival_started');
  });

  it('a customer no-show: 30-minute wait, fee and 10% trip to the artisan, the rest refunded; appeal upheld returns it', async () => {
    const id = await fundedJob(20_000);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/nobody-here`, tunde)).body.error.code, 'arrival_stage', 'check in first');
    await h.call('POST', `/v1/jobs/${id}/arrival/check-in`, tunde, await at(id));
    await selfie(id);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/nobody-here`, tunde)).status, 200);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/no-show`, tunde)).body.error.code, 'no_show_not_ready');
    // The artisan came 30 minutes early: 31 minutes later the booked time has only just started, so they keep waiting.
    h.clock.t += 31 * MIN;
    assert.deepEqual((await sweep(h.deps) as any).noShowReady, []);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/no-show`, tunde)).body.error.code, 'no_show_not_ready');
    h.clock.t += 30 * MIN;
    const sw = await sweep(h.deps);
    assert.ok((sw as any).noShowReady.includes(id), 'the artisan is told the wait is over');
    assert.deepEqual((await sweep(h.deps) as any).noShowReady, [], 'only once');
    assert.equal((await h.call('POST', `/v1/jobs/${id}/no-show`, cust)).status, 403);
    const refundsBefore = h.gw.refunds.length;
    const closed = await h.call('POST', `/v1/jobs/${id}/no-show`, tunde);
    assert.equal(closed.status, 200, JSON.stringify(closed.body));
    assert.equal(closed.body.status, 'cancelled');
    assert.equal(closed.body.noShow.feeToArtisan, 2_000);
    assert.equal(closed.body.noShow.tripToArtisan, 2_000);
    assert.equal(closed.body.noShow.refunded, 18_000);
    assert.deepEqual(h.gw.refunds.slice(refundsBefore).map((r) => r.amount), [18_000]);
    assert.equal(closed.body.noShow.artisanNet, 1_600 + 1_600, 'fee and trip after Sleek’s 20%');
    // Held for the 14-day appeal window: nothing new in the artisan's earnings or Sleek's revenue yet.
    // (The booking fee was already paid to the artisan when the price was agreed: only the trip is held.)
    const p = closed.body.noShow.payout;
    assert.equal(p.status, 'held');
    assert.equal(p.amount, 1_600);
    assert.equal(new Date(p.releaseAt).getTime() - new Date(closed.body.noShow.at).getTime(), 14 * 86_400_000);
    const types = (await h.deps.db.query<{ type: string }>('SELECT type FROM ledger WHERE job_id = $1', [id])).map((l) => l.type);
    assert.deepEqual(types, ['fee_release'], 'no trip money in earnings yet');
    assert.equal(await h.deps.db.one('SELECT 1 FROM ledger_lines WHERE source_id = $1', [`${id}:no_show`]), undefined, 'not in Sleek’s revenue yet');

    // Appeal: the customer only, once, with a real explanation.
    assert.equal((await h.call('POST', `/v1/jobs/${id}/no-show/appeal`, tunde, { text: 'I was home the whole time, honestly.' })).status, 403);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/no-show/appeal`, cust, { text: 'wrong' })).status, 400);
    const ev = await upload(h, cust, 'dispute_evidence', id);
    const ap = await h.call('POST', `/v1/jobs/${id}/no-show/appeal`, cust, { text: 'I was home the whole time; the gate bell is broken and I called him twice.', evidenceMediaIds: [ev] });
    assert.equal(ap.status, 200, JSON.stringify(ap.body));
    assert.equal(ap.body.noShow.appeal.status, 'open');
    assert.equal((await h.call('POST', `/v1/jobs/${id}/no-show/appeal`, cust, { text: 'Appealing again because I really want to.' })).body.error.code, 'already_appealed');
    assert.equal((await h.call('GET', '/v1/admin/no-show-appeals', admin)).body[0].id, id);
    // 15 days later the appeal is still open: the money keeps waiting for Sleek's decision.
    const t0 = h.clock.t;
    h.clock.t = t0 + 15 * 86_400_000;
    assert.ok(!((await sweep(h.deps)) as any).noShowPaid.includes(id));
    h.clock.t = t0;
    const before = h.gw.refunds.length;
    const dec = await h.call('POST', `/v1/admin/jobs/${id}/no-show-appeal`, admin, { decision: 'reversed', note: 'Call log shows two calls from the artisan unanswered; bell broken.' });
    assert.equal(dec.status, 200, JSON.stringify(dec.body));
    assert.equal(dec.body.noShow.appeal.returned, 4_000);
    assert.deepEqual(h.gw.refunds.slice(before).map((r) => r.amount).sort(), [2_000, 2_000], 'trip and fee back to their own payments');
    const rev = await h.deps.db.one<{ amount: string }>("SELECT amount FROM ledger WHERE job_id = $1 AND type = 'no_show_reversal'", [id]);
    assert.equal(Number(rev!.amount), -1_600, 'only the fee already paid out comes back from earnings; the held trip goes straight back');
    const after = await h.call('GET', `/v1/jobs/${id}`, cust);
    assert.equal(after.body.noShow.payout.status, 'returned');
    assert.equal((await h.call('POST', `/v1/admin/jobs/${id}/no-show-appeal`, admin, { decision: 'upheld', note: 'Trying to decide a second time here.' })).body.error.code, 'already_decided');
  });

  it('held no-show money is paid by the scheduler after 14 days, once, and at once when an appeal fails', async () => {
    // Two closed no-show jobs for another customer (copies of an existing job).
    const mine = (await h.call('GET', '/v1/me', cust)).body;
    const other = await h.deps.db.one<{ id: string }>("SELECT id FROM users WHERE role = 'customer' AND id <> $1 LIMIT 1", [mine.id ?? mine.user?.id]);
    const rows = [{ id: 'job_held_a' }, { id: 'job_held_b' }];
    for (const r of rows) {
      await h.deps.db.query(
        "INSERT INTO jobs (id, customer_id, artisan_id, status, window_start, window_end, data) SELECT $1, $2, artisan_id, 'cancelled', window_start, window_end, data || jsonb_build_object('id', $1::text, 'customerId', $2::text, 'status', 'cancelled') FROM jobs WHERE NOT (data ? 'noShow') LIMIT 1",
        [r.id, other!.id],
      );
    }
    const at = new Date(h.clock.t - 15 * 86_400_000).toISOString();
    const rec = (appeal?: object) => ({ at, waitedFrom: at, feeToArtisan: 0, tripToArtisan: 2_000, artisanNet: 1_600, refunded: 18_000, payout: { amount: 1_600, status: 'held', releaseAt: new Date(h.clock.t - 86_400_000).toISOString(), feeIds: [] }, ...(appeal ? { appeal } : {}) });
    const [a, b] = rows;
    await h.deps.db.query("UPDATE jobs SET data = jsonb_set(data, '{noShow}', $2::jsonb) WHERE id = $1", [a.id, JSON.stringify(rec())]);
    await h.deps.db.query("UPDATE jobs SET data = jsonb_set(data, '{noShow}', $2::jsonb) WHERE id = $1", [b.id, JSON.stringify(rec({ text: 'I was home all day long.', evidence: [], at, status: 'open' }))]);
    const paid = async (id: string) => (await h.deps.db.query<{ amount: string }>("SELECT amount FROM ledger WHERE job_id = $1 AND type = 'no_show_payout'", [id])).map((r) => Number(r.amount));
    const sw = (await sweep(h.deps)) as any;
    assert.deepEqual(sw.noShowPaid, [a.id]);
    assert.deepEqual(await paid(a.id), [1_600]);
    assert.ok(await h.deps.db.one('SELECT 1 FROM ledger_lines WHERE source_id = $1', [`${a.id}:no_show`]), 'now in Sleek’s revenue');
    assert.deepEqual(((await sweep(h.deps)) as any).noShowPaid, [], 'only once');
    assert.deepEqual(await paid(b.id), [], 'an open appeal waits');
    const admin = h.token('adm_sleek', 'admin');
    const dec = await h.call('POST', `/v1/admin/jobs/${b.id}/no-show-appeal`, admin, { decision: 'upheld', note: 'The check-in and selfie show the artisan waited at the gate.' });
    assert.equal(dec.status, 200, JSON.stringify(dec.body));
    assert.deepEqual(await paid(b.id), [1_600]);
    assert.equal(dec.body.noShow.payout.status, 'paid');
  });

  it('running late: the customer asks once for 15 or 30 minutes; the wait at the door grows by that much', async () => {
    const id = await fundedJob(20_000);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/late`, tunde, { minutes: 15 })).status, 403);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/late`, cust, { minutes: 45 })).body.error.code, 'cannot_be_late');
    const late = await h.call('POST', `/v1/jobs/${id}/arrival/late`, cust, { minutes: 30 });
    assert.equal(late.status, 200, JSON.stringify(late.body));
    assert.equal(late.body.arrival.late.minutes, 30);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/late`, cust, { minutes: 15 })).body.error.code, 'cannot_be_late', 'only once');
    const note = await h.deps.db.one<{ n: string }>("SELECT count(*) AS n FROM notifications WHERE user_id = 'art_tunde' AND data->>'title' = 'Customer running late'");
    assert.ok(Number(note!.n) >= 1, 'the artisan is told');
    await h.call('POST', `/v1/jobs/${id}/arrival/check-in`, tunde, await at(id));
    await selfie(id);
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/nobody-here`, tunde)).status, 200);
    // Checked in 30 minutes early: the normal wait ends 30 minutes after the start, plus 30 for running late.
    h.clock.t += 61 * MIN;
    assert.equal((await h.call('POST', `/v1/jobs/${id}/no-show`, tunde)).body.error.code, 'no_show_not_ready');
    assert.ok(!((await sweep(h.deps)) as any).noShowReady.includes(id));
    h.clock.t += 30 * MIN;
    assert.ok(((await sweep(h.deps)) as any).noShowReady.includes(id), 'told once the longer wait is over');
    assert.equal((await h.call('POST', `/v1/jobs/${id}/arrival/late`, cust, { minutes: 15 })).body.error.code, 'cannot_be_late');
  });

  it('saved addresses: checked, pinned near the area, unpaid requests follow, paid jobs keep theirs', async () => {
    const home = { label: 'Home', line1: '2 Test Close', area: 'Yaba', city: 'Lagos', state: 'Lagos' };
    const near = addressPoint(home)!.point;
    const far = await h.call('POST', '/v1/me/addresses', cust, { ...home, lat: 9.07, lng: 7.49 });
    assert.equal(far.body.error.code, 'bad_pin', 'Abuja pin for a Yaba address');
    assert.equal((await h.call('POST', '/v1/me/addresses', cust, { ...home, line1: 'Add your street address' })).body.error.code, 'bad_address');
    assert.equal((await h.call('POST', '/v1/me/addresses', cust, { ...home, lat: 6.5 })).status, 400, 'lat without lng');
    // A funded job and a new request, both at Home.
    const paid = await fundedJob(20_000);
    const window = weekdayAt(h.clock.t, 8, 5);
    const req = await h.call('POST', '/v1/jobs', cust, { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Check the brakes and the fan belt.', window, requestKind: 'install' });
    assert.equal(req.status, 201, JSON.stringify(req.body));
    const pin = { lat: near[0] + 0.001, lng: near[1] - 0.001 };
    const pinned = await h.call('PUT', '/v1/me/addresses/Home/pin', cust, { pin });
    assert.equal(pinned.status, 200, JSON.stringify(pinned.body));
    assert.equal(pinned.body.find((a: any) => a.label === 'Home').lat, Math.round(pin.lat * 1e6) / 1e6);
    assert.equal((await getJob(h.deps, req.body.id)).address.lat, Math.round(pin.lat * 1e6) / 1e6, 'the unpaid request follows');
    assert.equal((await getJob(h.deps, paid)).address.lat, undefined, 'the paid job keeps its address');
    assert.equal(addressPoint((await getJob(h.deps, req.body.id)).address)!.exact, true);
    // The artisan doesn't see the pin before payment.
    const asArtisan = (await h.call('GET', `/v1/jobs/${req.body.id}`, tunde)).body;
    assert.equal(asArtisan.address.lat, undefined);
    assert.equal((await h.call('PUT', '/v1/me/addresses/Home/pin', cust, { pin: { lat: 9.07, lng: 7.49 } })).body.error.code, 'bad_pin');
    // A new street clears the pin; rename with `was`.
    const moved = await h.call('POST', '/v1/me/addresses', cust, { ...home, label: 'Flat', was: 'Home', line1: '4 Test Close' });
    assert.equal(moved.status, 200, JSON.stringify(moved.body));
    const flat = moved.body.find((a: any) => a.label === 'Flat');
    assert.equal(flat.lat, undefined);
    assert.equal((await getJob(h.deps, req.body.id)).address.line1, '4 Test Close');
    assert.equal((await h.call('DELETE', '/v1/me/addresses/Flat', cust)).body.error.code, 'last_address');
    assert.equal((await h.call('POST', '/v1/me/addresses', cust, { ...home, label: 'Office', line1: '1 Office Road' })).status, 200);
    assert.equal((await h.call('DELETE', '/v1/me/addresses/Office', cust)).status, 200);
    assert.equal((await h.call('POST', `/v1/jobs/${req.body.id}/cancel`, cust, { reason: 'Changed my mind about this one.' })).status < 500, true);
  });

  it('no address yet: can’t book', async () => {
    const phone = '08032220077';
    const otp = await h.call('POST', '/v1/auth/otp', undefined, { phone });
    const ver = await h.call('POST', '/v1/auth/verify', undefined, { phone, code: otp.body.devCode });
    const reg = await h.call('POST', '/v1/auth/register', undefined, { registrationToken: ver.body.registrationToken, name: 'Ada Obi', role: 'customer', city: 'Lagos', area: 'Yaba', dateOfBirth: '1992-02-02' });
    await faceCheck(h, reg.body.token);
    const j = await h.call('POST', '/v1/jobs', reg.body.token, { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Fit a new car stereo and speakers.', window: weekdayAt(h.clock.t, 10, 6), requestKind: 'install' });
    assert.equal(j.body.error?.code, 'no_address', JSON.stringify(j.body));
  });

  it('3 no-shows in 90 days: the customer must pay in full for 60 days', async () => {
    const me = (await h.call('GET', '/v1/me', cust)).body;
    const userId = me.id ?? me.user?.id;
    assert.ok(userId);
    assert.equal(await customerMustPayInFull(h.deps, userId), false, 'the reversed no-show doesn’t count');
    const rows = await h.deps.db.query<{ id: string }>('SELECT id FROM jobs WHERE customer_id = $1 AND NOT (data ? \'noShow\') LIMIT 3', [userId]);
    assert.equal(rows.length, 3);
    for (const [i, r] of rows.entries()) {
      const at = new Date(h.clock.t - (i + 1) * 20 * 86_400_000).toISOString();
      await h.deps.db.query("UPDATE jobs SET data = jsonb_set(data, '{noShow}', $2::jsonb) WHERE id = $1", [r.id, JSON.stringify({ at, waitedFrom: at, feeToArtisan: 0, tripToArtisan: 0, artisanNet: 0, refunded: 0 })]);
    }
    assert.equal(await customerMustPayInFull(h.deps, userId), true);
    h.clock.t += 61 * 86_400_000;
    assert.equal(await customerMustPayInFull(h.deps, userId), false, 'over after 60 days');
  });
});
