import { seedArtisans, seedCustomers, seedJobs } from '../../data/seed';
import { CHECK_POINTS, checkSlots, marketCheckEligibility, marketVerified } from '../marketCheck';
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
    const a = { ...base(), marketCheck: { pointId: 'hub_yaba', slot: new Date().toISOString(), bookedAt: new Date().toISOString(), status: 'failed' as const, checkedAt: new Date().toISOString() } };
    expect(marketCheckEligibility(a).ok).toBe(false);
  });
  it('passing adds the badge, trust and ranking', () => {
    const a = base();
    const passed = { ...a, marketCheck: { pointId: 'hub_ladipo', slot: new Date().toISOString(), bookedAt: new Date().toISOString(), status: 'passed' as const } };
    expect(marketVerified(passed)).toBe(true);
    expect(badgesFor(passed, Date.now(), (x) => x).some((b) => b.kind === 'market')).toBe(true);
    expect(trustScore(passed, Date.now())).toBeGreaterThanOrEqual(trustScore(a, Date.now()));
    expect(rankScore(passed, 'mechanic', Date.now()).total).toBeGreaterThan(rankScore(a, 'mechanic', Date.now()).total);
  });
  it('offers future slots only on open days', () => {
    const from = new Date();
    for (const p of CHECK_POINTS) {
      const slots = checkSlots(p, from, 3);
      expect(slots.length).toBeGreaterThan(0);
      for (const s of slots) {
        expect(s.getTime()).toBeGreaterThan(from.getTime());
        expect(p.days).toContain(s.getDay());
      }
    }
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
