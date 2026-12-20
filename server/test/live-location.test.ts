import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { GoogleMaps } from '../src/providers/maps';
import { fund, setup, weekdayAt, type Harness, checkIn } from './helpers';

describe('live location on the way to a job', () => {
  let h: Harness;
  let cust: string;
  let tunde: string;
  let jobId: string;
  let window: { start: string; end: string };

  before(async () => {
    h = await setup();
    cust = h.token('cus_amaka', 'customer');
    tunde = h.token('art_tunde', 'artisan');
    window = weekdayAt(h.clock.t, 10);
    const j = await h.call('POST', '/v1/jobs', cust, { artisanId: 'art_tunde', categoryId: 'mechanic', description: 'Car won’t start in the morning.', window });
    assert.equal(j.status, 201, JSON.stringify(j.body));
    jobId = j.body.id;
    await h.call('POST', `/v1/jobs/${jobId}/price-offers`, tunde, { amount: 15000 });
    await h.call('POST', `/v1/jobs/${jobId}/price-offers/accept`, cust);
    await fund(h, jobId, cust);
  });
  after(async () => h.close());

  it('refuses positions before “I’m on my way”', async () => {
    const r = await h.call('POST', `/v1/jobs/${jobId}/location`, tunde, { lat: 6.5, lng: 3.35 });
    assert.equal(r.status, 422, JSON.stringify(r.body));
    const g = await h.call('GET', `/v1/jobs/${jobId}/live`, cust);
    assert.equal(g.body.sharing, false);
  });

  it('shares the pro’s position with the customer while on the way', async () => {
    h.clock.t = new Date(window.start).getTime() - 60 * 60_000;
    const en = await h.call('POST', `/v1/jobs/${jobId}/en-route`, tunde);
    assert.equal(en.status, 200, JSON.stringify(en.body));
    const p = await h.call('POST', `/v1/jobs/${jobId}/location`, tunde, { lat: 6.5008, lng: 3.3533, heading: 40 });
    assert.equal(p.status, 200, JSON.stringify(p.body));
    const g = await h.call('GET', `/v1/jobs/${jobId}/live`, cust);
    assert.equal(g.body.sharing, true);
    assert.equal(g.body.live.lat, 6.5008);
    assert.equal(g.body.live.stale, false);
    assert.equal(g.body.route.provider, 'straight_line');
    assert.ok(g.body.route.etaMin >= 1);
  });

  it('only the job’s artisan can send, only the parties can read, and only inside Nigeria', async () => {
    assert.equal((await h.call('POST', `/v1/jobs/${jobId}/location`, cust, { lat: 6.5, lng: 3.35 })).status, 403);
    assert.equal((await h.call('POST', `/v1/jobs/${jobId}/location`, h.token('art_sola', 'artisan'), { lat: 6.5, lng: 3.35 })).status, 403);
    assert.equal((await h.call('GET', `/v1/jobs/${jobId}/live`, h.token('art_sola', 'artisan'))).status, 403);
    assert.equal((await h.call('POST', `/v1/jobs/${jobId}/location`, tunde, { lat: 51.5, lng: -0.1 })).status, 400);
  });

  it('marks an old position as stale', async () => {
    h.clock.t += 3 * 60_000;
    const g = await h.call('GET', `/v1/jobs/${jobId}/live`, cust);
    assert.equal(g.body.live.stale, true);
  });

  it('deletes the position when work starts', async () => {
    h.clock.t = new Date(window.start).getTime();
    await checkIn(h, jobId, tunde);
    const s = await h.call('POST', `/v1/jobs/${jobId}/start`, tunde);
    assert.equal(s.status, 200, JSON.stringify(s.body));
    const rows = await h.deps.db.query('SELECT 1 FROM job_live_location WHERE job_id = $1', [jobId]);
    assert.equal(rows.length, 0);
    const g = await h.call('GET', `/v1/jobs/${jobId}/live`, cust);
    assert.equal(g.body.sharing, false);
  });
});

describe('Google routes', () => {
  it('decodes the route and traffic time, and falls back to a straight line on errors', async () => {
    const ok = new GoogleMaps('k', (async () => ({ json: async () => ({ status: 'OK', routes: [{ overview_polyline: { points: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' }, legs: [{ duration: { value: 600 }, duration_in_traffic: { value: 900 }, distance: { value: 4200 } }] }] }) })) as unknown as typeof fetch);
    const r = await ok.route({ lat: 6.5, lng: 3.35 }, { lat: 6.51, lng: 3.37 });
    assert.equal(r.provider, 'google');
    assert.equal(r.durationSec, 900);
    assert.deepEqual(r.points[0], { lat: 38.5, lng: -120.2 });
    assert.equal(r.points.length, 3);
    const bad = new GoogleMaps('k', (async () => ({ json: async () => ({ status: 'REQUEST_DENIED' }) })) as unknown as typeof fetch);
    assert.equal((await bad.route({ lat: 6.5, lng: 3.35 }, { lat: 6.51, lng: 3.37 })).provider, 'straight_line');
  });
});
