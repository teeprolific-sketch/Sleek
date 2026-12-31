import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { sellerIdFor } from '../../src/data/seed';
import { sellerDeliveryFee } from '../src/services/misc';
import { fund, setup, upload, weekdayAt, type Harness, checkIn, faceCheck } from './helpers';

const H = 3_600_000;

async function register(h: Harness, phone: string, name: string) {
  const otp = await h.call('POST', '/v1/auth/otp', undefined, { phone });
  const ver = await h.call('POST', '/v1/auth/verify', undefined, { phone, code: otp.body.devCode });
  const reg = await h.call('POST', '/v1/auth/register', undefined, { registrationToken: ver.body.registrationToken, name, role: 'customer', city: 'Lagos', area: 'Yaba', dateOfBirth: '1990-05-14' });
  assert.equal(reg.status, 200, JSON.stringify(reg.body));
  await h.call('POST', '/v1/me/addresses', reg.body.token, { label: 'Home', line1: '2 Test Close', area: 'Yaba', city: 'Lagos', state: 'Lagos' });
  await faceCheck(h, reg.body.token); // these tests book more than 2 jobs
  return reg.body.token as string;
}

async function fundedJob(h: Harness, cust: string, window: { start: string; end: string }, amount: number) {
  const tunde = h.token('art_tunde', 'artisan');
  const j = await h.call('POST', '/v1/jobs', cust, { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Engine light is on and car jerks.', window });
  assert.equal(j.status, 201, JSON.stringify(j.body));
  await h.call('POST', `/v1/jobs/${j.body.id}/price-offers`, tunde, { amount });
  await h.call('POST', `/v1/jobs/${j.body.id}/price-offers/accept`, cust);
  await fund(h, j.body.id, cust);
  return j.body.id as string;
}

async function complete(h: Harness, cust: string, jobId: string, window: { start: string }) {
  const tunde = h.token('art_tunde', 'artisan');
  h.clock.t = new Date(window.start).getTime();
  await checkIn(h, jobId, tunde);
  await h.call('POST', `/v1/jobs/${jobId}/start`, tunde);
  const p = await upload(h, tunde, 'proof_of_work', jobId);
  await h.call('POST', `/v1/jobs/${jobId}/proof`, tunde, { mediaIds: [p] });
  const ap = await h.call('POST', `/v1/jobs/${jobId}/approve`, cust);
  assert.equal(ap.body.status, 'completed', JSON.stringify(ap.body));
  return ap.body;
}

async function lines(h: Harness, sourceId: string) {
  return h.deps.db.query<{ line_type: string; payee_id: string; gross: string; sleek_commission: string; artisan_share: string; reserve: string; rate_bps: number }>(
    'SELECT line_type, payee_id, gross, sleek_commission, artisan_share, reserve, rate_bps FROM ledger_lines WHERE source_id = $1 ORDER BY line_type',
    [sourceId],
  );
}

describe('Money v2: Sleek earns 20% of every transaction line (Section 1a)', () => {
  let h: Harness;
  let cust: string;
  let admin: string;
  let tunde: string;

  before(async () => {
    h = await setup();
    cust = await register(h, '08071112222', 'Bisi Lawal');
    admin = h.token('adm_sleek', 'admin');
    tunde = h.token('art_tunde', 'artisan');
  });
  after(() => h.close());

  it('job release writes one line in kobo: 20% to Sleek, 80% to the artisan, reserve from Sleek’s share', async () => {
    const w = weekdayAt(h.clock.t, 10, 3, 2);
    const id = await fundedJob(h, cust, w, 20_001);
    const before = (await h.call('GET', '/v1/earnings', tunde)).body.balance;
    const job = await complete(h, cust, id, w);
    assert.equal(job.escrow.commission, 4000.2);
    assert.equal(job.escrow.releasedToArtisan, 16000.8);
    const [l] = await lines(h, id);
    assert.deepEqual(
      { t: l.line_type, payee: l.payee_id, gross: Number(l.gross), sleek: Number(l.sleek_commission), share: Number(l.artisan_share), reserve: Number(l.reserve), bps: l.rate_bps },
      { t: 'job', payee: 'art_tunde', gross: 2_000_100, sleek: 400_020, share: 1_600_080, reserve: 80_004, bps: 2000 },
    );
    assert.equal((await h.call('GET', '/v1/earnings', tunde)).body.balance, before + 16000.8, 'artisan ledger keeps kobo precision');
  });

  it('tips are recorded with no Sleek commission (D11)', async () => {
    h.clock.t = Date.now();
    const w = weekdayAt(h.clock.t, 9, 5, 1);
    const id = await fundedJob(h, cust, w, 15_000);
    await complete(h, cust, id, w);
    const t = await h.call('POST', `/v1/jobs/${id}/tip`, cust, { amount: 2000 });
    const wh = h.gw.completeCharge(t.body.reference);
    await h.call('POST', '/v1/webhooks/paystack', undefined, wh.body, { 'x-paystack-signature': wh.signature });
    const tip = (await lines(h, id)).find((l) => l.line_type === 'tip')!;
    assert.equal(Number(tip.gross), 200_000);
    assert.equal(Number(tip.sleek_commission), 0);
    assert.equal(Number(tip.artisan_share), 200_000);
  });

  it('a late cancellation fee is a transaction line too: Sleek takes 20% of it', async () => {
    h.clock.t = Date.now();
    const w = weekdayAt(h.clock.t, 11, 7, 1);
    const id = await fundedJob(h, cust, w, 20_000);
    h.clock.t = new Date(w.start).getTime() - 2 * H;
    const r = await h.call('POST', `/v1/jobs/${id}/cancel`, cust, { reason: 'Plans changed' });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.cancellation.artisanCompensation, 2000);
    assert.equal(r.body.escrow.releasedToArtisan, 1600);
    const [l] = await lines(h, id);
    assert.equal(l.line_type, 'cancellation_fee');
    assert.equal(Number(l.sleek_commission), 40_000);
    assert.equal(Number(l.artisan_share), 160_000);
    const [led] = await h.deps.db.query<{ amount: string }>("SELECT amount FROM ledger WHERE job_id = $1 AND type = 'cancellation_fee'", [id]);
    assert.equal(Number(led.amount), 1600);
  });

  it('shop orders: each seller’s own delivery fee; product and delivery lines on delivery', async () => {
    h.clock.t = Date.now();
    const seller = sellerIdFor('Ladipo Spares');
    const fee = sellerDeliveryFee(seller);
    const q = await h.call('POST', '/v1/orders/quote', cust, { lines: [{ itemId: 'p_brake_pads', qty: 1 }] });
    assert.equal(q.body.deliveryFee, fee, 'delivery fee is the seller’s, not Sleek’s');
    const o = await h.call('POST', '/v1/orders', cust, { lines: [{ itemId: 'p_brake_pads', qty: 1 }], deliverTo: 'customer', address: '2 Test Close, Yaba' });
    assert.equal(o.status, 201, JSON.stringify(o.body));
    const oid = o.body.order.id;
    assert.equal((await h.call('PATCH', `/v1/admin/orders/${oid}`, admin, { status: 'delivered' })).status, 200);
    assert.equal((await h.call('PATCH', `/v1/admin/orders/${oid}`, admin, { status: 'delivered' })).status, 200);
    const ls = await lines(h, oid);
    const product = ls.find((l) => l.line_type === 'product')!;
    assert.equal(product.payee_id, seller);
    assert.equal(Number(product.gross), 1_600_000);
    assert.equal(Number(product.sleek_commission), 320_000);
    assert.equal(ls.filter((l) => l.line_type === 'product').length, 1, 'no double count on a repeated status update');
    if (fee > 0) assert.equal(Number(ls.find((l) => l.line_type === 'delivery_fee')!.sleek_commission), fee * 100 * 0.2);
  });

  it('revenue report: Sleek’s commission by type, GMV beside it, admins only', async () => {
    assert.equal((await h.call('GET', '/v1/admin/revenue', tunde)).status, 403);
    const r = await h.call('GET', '/v1/admin/revenue', admin);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.byType.tip.revenueNaira, 0);
    assert.ok(r.body.revenueNaira > 0);
    assert.ok(r.body.gmvNaira > r.body.revenueNaira);
    const m = await h.call('GET', '/v1/admin/metrics', admin);
    assert.equal(m.body.revenue, r.body.revenueNaira);
    assert.equal(m.body.gmv, r.body.gmvNaira);
  });

  it('the rate is a versioned config value: a change needs a reason and applies to the next payment', async () => {
    assert.equal((await h.call('POST', '/v1/admin/config/rate', admin, { key: 'commission_bps', bps: 1500, reason: '' })).status, 400);
    assert.equal((await h.call('POST', '/v1/admin/config/rate', admin, { key: 'commission_bps', bps: 20_000, reason: 'typo' })).status, 400);
    const ok = await h.call('POST', '/v1/admin/config/rate', admin, { key: 'commission_bps', bps: 1500, reason: 'Founder test of the config path' });
    assert.equal(ok.body.version, 2);
    h.clock.t = Date.now();
    const w = weekdayAt(h.clock.t, 14, 9, 1);
    const id = await fundedJob(h, cust, w, 10_000);
    const job = await complete(h, cust, id, w);
    assert.equal(job.escrow.commission, 1500);
    const [l] = await lines(h, id);
    assert.equal(l.rate_bps, 1500);
    const [hist] = await h.deps.db.query<{ n: string }>("SELECT count(*) AS n FROM config_history WHERE key = 'commission_bps'");
    assert.equal(Number(hist.n), 1);
  });

  it('feature flags default on for launch (D17), voice notes off until speech-to-text', async () => {
    const f = await h.call('GET', '/v1/admin/flags', admin);
    const map = Object.fromEntries(f.body.map((x: { key: string; enabled: boolean }) => [x.key, x.enabled]));
    assert.deepEqual(map, { agencies: true, chat_voice_notes: false, rider_delivery: true, sleek_services: true, ugent: true });
  });
});
