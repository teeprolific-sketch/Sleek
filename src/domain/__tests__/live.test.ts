import { seedArtisans, seedCustomers, seedJobs } from '../../data/seed';
import { checkSlots, marketCheckEligibility, marketVerified, validPlace, VISIT_DAYS } from '../marketCheck';
import { rankScore } from '../ranking';
import { canTrack, trackableJob, trackState, tripMinutes } from '../tracking';
import { badgesFor, trustScore } from '../trust';
import type { Artisan, Job } from '../types';
import { detectNeed, urgencyDays } from '../voiceIntent';

describe('Go live: understanding what people say', () => {
  const cases: [string, string][] = [
    ['My kitchen tap is leaking and water is everywhere', 'plumber'],
    ['There is no light in my sitting room, the socket is sparking', 'electrician'],
    ['I am moving to a new flat this weekend and need help packing', 'movers'],
    ['My car won’t start, the engine just clicks', 'mechanic'],
    ['I need makeup and gele for a wedding', 'makeup'],
    ['my gen no gree start', 'generator_tech'],
    ['the AC is not cooling at all', 'ac_tech'],
    ['I have a flat tyre on the expressway', 'vulcanizer'],
    ['cockroaches everywhere in the kitchen, I need fumigation', 'fumigation'],
    ['I want someone to sew agbada for me', 'tailor'],
  ];
  it.each(cases)('“%s” → %s', (text, cat) => {
    expect(detectNeed(text).categoryId).toBe(cat);
  });
  it('prefers the specific trade (car AC over AC)', () => {
    expect(detectNeed('my car ac is blowing hot air').categoryId).toBe('auto_ac');
  });
  it('spots emergencies and timing', () => {
    const n = detectNeed('Burst pipe! water everywhere, come now');
    expect(n.emergency).toBe(true);
    expect(n.urgency).toBe('now');
    expect(urgencyDays(detectNeed('paint my room next week').urgency)).toBe(7);
    expect(urgencyDays(detectNeed('fix my door tomorrow').urgency)).toBe(1);
  });
  it('says so when it can’t tell', () => {
    const n = detectNeed('hello can you help me');
    expect(n.categoryId).toBeNull();
    expect(n.confidence).toBe(0);
  });
});

describe('Market Verified (in-person, Lagos)', () => {
  const base = (): Artisan => seedArtisans().find((a) => a.id === 'art_tunde')!;
  it('Lagos artisans with ID and a verified trade can book', () => {
    expect(marketCheckEligibility(base()).ok).toBe(true);
  });
  it('other cities wait', () => {
    expect(marketCheckEligibility({ ...base(), city: 'Abuja' }).ok).toBe(false);
  });
  it('a failed check waits 30 days', () => {
    const a = { ...base(), marketCheck: { place: { name: 'Stall 3, Tejuosho Market', area: 'Yaba' }, slot: new Date().toISOString(), bookedAt: new Date().toISOString(), status: 'failed' as const, checkedAt: new Date().toISOString() } };
    expect(marketCheckEligibility(a).ok).toBe(false);
  });
  it('passing adds the badge, trust and ranking', () => {
    const a = base();
    const passed = { ...a, marketCheck: { place: { name: 'Workshop 7, Ladipo', area: 'Mushin' }, slot: new Date().toISOString(), bookedAt: new Date().toISOString(), status: 'passed' as const } };
    expect(marketVerified(passed)).toBe(true);
    expect(badgesFor(passed, Date.now(), (x) => x).some((b) => b.kind === 'market')).toBe(true);
    expect(trustScore(passed, Date.now())).toBeGreaterThanOrEqual(trustScore(a, Date.now()));
    expect(rankScore(passed, 'mechanic', Date.now()).total).toBeGreaterThan(rankScore(a, 'mechanic', Date.now()).total);
  });
  it('offers future slots only on open days', () => {
    const from = new Date();
    const slots = checkSlots(from, 3);
    expect(slots.length).toBeGreaterThan(0);
    for (const s of slots) {
      expect(s.getTime()).toBeGreaterThan(from.getTime());
      expect(VISIT_DAYS).toContain(s.getDay());
    }
  });
  it('needs the artisan’s own place (no fixed hubs)', () => {
    expect(validPlace({ name: 'Stall 14, Ladipo Market', area: 'Mushin' })).toBeNull();
    expect(validPlace({ name: '', area: 'Mushin' })).not.toBeNull();
  });
});

describe('Live map', () => {
  const { jobs } = seedJobs(seedCustomers()[0]);
  const enroute = jobs.find((j) => j.id === 'job_demo_enroute')!;
  it('tracks only paid jobs', () => {
    expect(canTrack(enroute)).toBe(true);
    expect(canTrack({ ...enroute, escrow: { ...enroute.escrow, state: 'none' } } as Job)).toBe(false);
  });
  it('moves from on the way to arrived, then stops sharing when work starts', () => {
    const start = new Date(enroute.enRouteAt!).getTime();
    const trip = tripMinutes(2);
    const mid = trackState(enroute, { area: 'Surulere', city: 'Lagos' }, enroute.address, start + 60_000);
    expect(mid.phase).toBe('on_the_way');
    expect(mid.live).toBe(true);
    const end = trackState(enroute, { area: 'Surulere', city: 'Lagos' }, enroute.address, start + (trip + 30) * 60_000);
    expect(end.phase).toBe('arrived');
    const working = trackState({ ...enroute, status: 'in_progress' }, null, null, Date.now());
    expect(working.live).toBe(false);
  });
  it('the Live map shortcut opens the job that is on the way', () => {
    expect(trackableJob(jobs, enroute.customerId)?.id).toBe('job_demo_enroute');
    expect(trackableJob(jobs, 'art_musa')?.id).toBe('job_demo_enroute');
  });
});

describe('Real map: positions and sharing', () => {
  const { decodePolyline, pointAlong, validPosition, sharingActive, liveView, LIVE_STALE_MS } = require('../tracking') as typeof import('../tracking');
  const now = Date.parse('2026-12-18T10:00:00Z');
  const base = seedJobs(seedCustomers()[0]).jobs.find((j) => j.id === 'job_demo_enroute')!;
  const enroute: Job = { ...base, status: 'funded', enRouteAt: new Date(now - 3 * 60_000).toISOString(), escrow: { ...base.escrow, state: 'held' } };
  const musa = seedArtisans().find((a) => a.id === 'art_musa')!;

  it('decodes a Google route line', () => {
    const pts = decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
    expect(pts).toHaveLength(3);
    expect(pts[0]).toEqual({ lat: 38.5, lng: -120.2 });
    expect(pts[2]).toEqual({ lat: 43.252, lng: -126.453 });
  });

  it('finds a point part of the way along a route', () => {
    const path = [{ lat: 6.5, lng: 3.3 }, { lat: 6.5, lng: 3.4 }, { lat: 6.6, lng: 3.4 }];
    expect(pointAlong(path, 0)).toEqual(path[0]);
    expect(pointAlong(path, 1)).toEqual(path[2]);
    const mid = pointAlong(path, 0.5);
    expect(mid.lat).toBeCloseTo(6.5);
    expect(mid.lng).toBeCloseTo(3.4);
  });

  it('accepts positions only inside Nigeria', () => {
    expect(validPosition({ lat: 6.52, lng: 3.38 })).toBe(true);
    expect(validPosition({ lat: 51.5, lng: -0.12 })).toBe(false);
    expect(validPosition({ lat: NaN, lng: 3.3 })).toBe(false);
  });

  it('shares only between "on my way" and the start of work', () => {
    expect(sharingActive(enroute)).toBe(true);
    expect(sharingActive({ ...enroute, enRouteAt: undefined })).toBe(false);
    expect(sharingActive({ ...enroute, status: 'in_progress' })).toBe(false);
  });

  it('uses the pro’s real position when it is fresh, and estimates otherwise', () => {
    const est = liveView(enroute, musa, 0.5, now);
    expect(est.isLive).toBe(false);
    expect(est.from && est.to && est.position).toBeTruthy();

    const live = liveView({ ...enroute, live: { lat: 6.5, lng: 3.37, at: new Date(now - 20_000).toISOString() } }, musa, 0.5, now);
    expect(live.isLive).toBe(true);
    expect(live.position).toEqual({ lat: 6.5, lng: 3.37 });
    expect(live.kmLeft).not.toBeNull();
    expect(live.etaMin).not.toBeNull();

    const stale = liveView({ ...enroute, live: { lat: 6.5, lng: 3.37, at: new Date(now - LIVE_STALE_MS - 1000).toISOString() } }, musa, 0.5, now);
    expect(stale.isLive).toBe(false);
  });
});
