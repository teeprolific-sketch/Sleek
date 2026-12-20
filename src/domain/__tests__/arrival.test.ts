import { addressPoint, arrivalStage, canAppealNoShow, canCloseNoShow, checkDistance, makeDoorCode, newArrival, noShowSplit, validContact, weakCode } from '../arrival';
import type { Job } from '../types';

const HOUR = 3_600_000;
const now = Date.parse('2026-12-20T10:00:00Z');
const base = (p: Partial<Job> = {}) => ({ status: 'funded', escrow: { state: 'held', amount: 20_000 }, window: { start: new Date(now + 30 * 60_000).toISOString(), end: new Date(now + 3 * HOUR).toISOString() }, arrival: newArrival('me'), ...p }) as unknown as Job;

describe('arrival check', () => {
  it('makes 4-digit codes that are not easy to guess', () => {
    for (let i = 0; i < 500; i++) {
      const c = makeDoorCode();
      expect(c).toMatch(/^\d{4}$/);
      expect(weakCode(c)).toBe(false);
    }
    expect(['1111', '1234', '4321', '0000', '6789', '6000', '1212', '7177'].every(weakCode)).toBe(true);
    expect(weakCode('4821')).toBe(false);
  });

  it('needs a name and phone for someone else', () => {
    expect(validContact({ name: 'M', phone: '0803' })).toBeTruthy();
    expect(validContact({ name: 'Mama Ngozi', phone: '0803 123 4567' })).toBeNull();
  });

  it('checks the artisan is at the address', () => {
    const addr = { area: 'Lekki Phase 1', city: 'Lagos' };
    const p = addressPoint(addr)!;
    expect(p.exact).toBe(false);
    expect(checkDistance(addr, { lat: p.point[0] + 0.001, lng: p.point[1] }).ok).toBe(true);
    expect(checkDistance(addr, { lat: 9.07, lng: 7.49 }).ok).toBe(false); // Abuja
    const exact = { ...addr, lat: 6.4474, lng: 3.4723 };
    expect(checkDistance(exact, { lat: 6.4474, lng: 3.4743 }).ok).toBe(false); // ~220 m off an exact pin
    expect(checkDistance(exact, { lat: 6.4475, lng: 3.4725 }).ok).toBe(true);
  });

  it('moves through the stages before work can start', () => {
    expect(arrivalStage(base({ window: { start: new Date(now + 3 * HOUR).toISOString(), end: new Date(now + 5 * HOUR).toISOString() } }), now)).toBe('not_due');
    expect(arrivalStage(base(), now)).toBe('arrive');
    const at = new Date(now).toISOString();
    expect(arrivalStage(base({ arrival: { ...newArrival('me'), arrivedAt: at } }), now)).toBe('selfie');
    const sel = { uri: 'x', score: 0.93, passed: true, at, tries: 1 };
    expect(arrivalStage(base({ arrival: { ...newArrival('me'), arrivedAt: at, selfie: sel } }), now)).toBe('code');
    expect(arrivalStage(base({ arrival: { ...newArrival('remote'), arrivedAt: at, selfie: sel } }), now)).toBe('waiting_customer');
    expect(arrivalStage(base({ arrival: { ...newArrival('me'), arrivedAt: at, selfie: sel, lockedAt: at } }), now)).toBe('locked');
    expect(arrivalStage(base({ arrival: { ...newArrival('me'), clearedAt: at } }), now)).toBe('cleared');
  });

  it('only closes a no-show after the 30-minute wait', () => {
    const at = new Date(now).toISOString();
    const sel = { uri: 'x', score: 0.93, passed: true, at, tries: 1 };
    const j = base({ arrival: { ...newArrival('me'), arrivedAt: at, selfie: sel, nobodyAt: at } });
    expect(canCloseNoShow(j, now + 29 * 60_000)).toBe(false);
    expect(canCloseNoShow(j, now + 30 * 60_000)).toBe(true);
    expect(canCloseNoShow(base({ arrival: { ...newArrival('me'), arrivedAt: at, nobodyAt: at } }), now + HOUR)).toBe(false); // no selfie = no proof
  });

  it('splits a no-show: fee in full, 10% for the trip, the rest back; appeal within 14 days', () => {
    expect(noShowSplit(50_000, 42_500, 7_500)).toEqual({ trip: 5_000, refund: 37_500, fees: 7_500 });
    expect(noShowSplit(50_000, 3_000, 0)).toEqual({ trip: 3_000, refund: 0, fees: 0 });
    const n = { at: new Date(now).toISOString(), waitedFrom: '', feeToArtisan: 0, tripToArtisan: 0, artisanNet: 0, refunded: 0 };
    expect(canAppealNoShow({ noShow: n }, now + 13 * 24 * HOUR)).toBe(true);
    expect(canAppealNoShow({ noShow: n }, now + 15 * 24 * HOUR)).toBe(false);
    expect(canAppealNoShow({ noShow: { ...n, appeal: { text: 'x', evidence: [], at: n.at, status: 'open' } } }, now)).toBe(false);
  });
});
