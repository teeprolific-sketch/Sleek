import { addressPoint, artisanArrivalView, codeInMessage, noShowReadyAt, arrivalStage, mustPayInFull, noShowCounts, canAppealNoShow, canCloseNoShow, checkDistance, makeDoorCode, newArrival, noShowSplit, validContact, weakCode, noShowReleaseAt, noShowReleaseDue, noShowReversalDebit, commissionEarned } from '../arrival';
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
    // The booked time started 10 minutes ago, so the 30-minute wait runs from the report.
    const started = { start: new Date(now - 10 * 60_000).toISOString(), end: new Date(now + 2 * HOUR).toISOString() };
    const j = base({ window: started, arrival: { ...newArrival('me'), arrivedAt: at, selfie: sel, nobodyAt: at } });
    expect(canCloseNoShow(j, now + 29 * 60_000)).toBe(false);
    expect(canCloseNoShow(j, now + 30 * 60_000)).toBe(true);
    // Arrived early (the booked time is 30 minutes away): the wait counts from the booked time.
    const early = base({ arrival: { ...newArrival('me'), arrivedAt: at, selfie: sel, nobodyAt: at } });
    expect(canCloseNoShow(early, now + 30 * 60_000)).toBe(false);
    expect(canCloseNoShow(early, now + 60 * 60_000)).toBe(true);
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

  it('3 no-shows within 90 days: pay in full for the next 60 days; an upheld appeal doesn’t count', () => {
    const d = (days: number) => new Date(now - days * 24 * HOUR).toISOString();
    expect(mustPayInFull([d(10), d(40), d(80)], now)).toBe(true);
    expect(mustPayInFull([d(10), d(40)], now)).toBe(false);
    expect(mustPayInFull([d(10), d(60), d(120)], now)).toBe(false); // 110 days apart
    expect(mustPayInFull([d(70), d(100), d(130)], now)).toBe(false); // third one over 60 days ago
    const n = { at: d(1), waitedFrom: d(1), feeToArtisan: 0, tripToArtisan: 0, artisanNet: 0, refunded: 0 };
    expect(noShowCounts({ noShow: n })).toBe(true);
    expect(noShowCounts({ noShow: { ...n, appeal: { text: 'x', evidence: [], at: n.at, status: 'reversed' } } })).toBe(false);
    expect(noShowCounts({})).toBe(false);
  });

  it('the artisan’s copy never has the door code or the full phone number', () => {
    const a = { ...newArrival('someone', { name: 'Mama Ngozi', phone: '08031234567' }), code: '4829' };
    const v = artisanArrivalView(a);
    expect(v.code).toBe('');
    expect(v.contact).toEqual({ name: 'Mama Ngozi', phone: '•••• 4567' });
    expect(JSON.stringify(v)).not.toContain('4829');
    expect(a.code).toBe('4829'); // the original is untouched
  });

  it('an early artisan’s wait counts from the booked start time', () => {
    const window = { start: new Date(now).toISOString(), end: new Date(now + 2 * HOUR).toISOString() };
    const early = new Date(now - 50 * 60_000).toISOString();
    expect(noShowReadyAt({ window, arrival: { ...newArrival('me'), nobodyAt: early } })).toBe(now + 30 * 60_000);
    const late = new Date(now + 10 * 60_000).toISOString();
    expect(noShowReadyAt({ window, arrival: { ...newArrival('me'), nobodyAt: late } })).toBe(now + 40 * 60_000);
    expect(noShowReadyAt({ window, arrival: newArrival('me') })).toBeNull();
  });

  it('spots the live door code in a chat message, even spaced out', () => {
    const j = { status: 'funded' as const, arrival: { ...newArrival('me'), code: '4829' } };
    for (const t of ['code is 4829', '4 8 2 9', '48-29', 'it’s 4.8.2.9']) expect(codeInMessage(j, t)).toBe(true);
    for (const t of ['₦14,829 is fine', 'price 148290', 'see you at 4pm', '1234']) expect(codeInMessage(j, t)).toBe(false);
    expect(codeInMessage({ ...j, arrival: { ...j.arrival, clearedAt: 'x' } }, '4829')).toBe(false);
    expect(codeInMessage({ ...j, status: 'in_progress' as const }, '4829')).toBe(false);
  });
});

describe('no-show money held for the appeal window', () => {
  const base = { at: '2026-12-01T10:00:00.000Z', waitedFrom: '2026-12-01T09:30:00.000Z', feeToArtisan: 5000, tripToArtisan: 2000, artisanNet: 5600, refunded: 18000 };
  const payout = (status: 'held' | 'paid' | 'returned') => ({ amount: 5600, status, releaseAt: noShowReleaseAt(base.at), feeIds: [] });
  it('is released 14 days after the no-show, never while an appeal is open', () => {
    expect(noShowReleaseAt(base.at)).toBe('2026-12-15T10:00:00.000Z');
    const due = Date.parse('2026-12-15T10:00:00.000Z');
    expect(noShowReleaseDue({ noShow: { ...base, payout: payout('held') } }, due - 1)).toBe(false);
    expect(noShowReleaseDue({ noShow: { ...base, payout: payout('held') } }, due)).toBe(true);
    expect(noShowReleaseDue({ noShow: { ...base, payout: payout('held'), appeal: { text: 'x', evidence: [], at: base.at, status: 'open' } } }, due)).toBe(false);
    expect(noShowReleaseDue({ noShow: { ...base, payout: payout('paid') } }, due)).toBe(false);
    expect(noShowReleaseDue({ noShow: base }, due)).toBe(false); // old records were paid at once
  });
  it('a reversed appeal only takes back what was already paid out', () => {
    expect(noShowReversalDebit({ ...base, payout: payout('held') })).toBe(0);
    expect(noShowReversalDebit({ ...base, payout: payout('paid') })).toBe(5600);
    expect(noShowReversalDebit(base)).toBe(5600);
    expect(noShowReversalDebit({ ...base, artisanNet: 9600, payout: payout('held') })).toBe(4000); // a fee paid earlier, at price agreed
  });
});

describe('Sleek commission actually earned', () => {
  const fee = (id: string, commission: number) => ({ id, type: 'booking', amount: 5000, status: 'released', commission, toArtisan: 5000 - commission }) as never;
  const at = '2026-12-01T10:00:00.000Z';
  const ns = (status: 'held' | 'paid' | 'returned', feeIds: string[]) => ({ at, waitedFrom: at, feeToArtisan: 5000, tripToArtisan: 2000, artisanNet: 5600, refunded: 0, payout: { amount: 5600, status, releaseAt: at, feeIds } });
  it('leaves out no-show money on hold or returned', () => {
    const escrow = { state: 'partially_refunded' as const, amount: 20000, commission: 400 };
    expect(commissionEarned({ escrow, fees: [fee('f1', 1000)] })).toEqual({ job: 400, fees: 1000 });
    expect(commissionEarned({ escrow, fees: [fee('f1', 1000), fee('f0', 500)], noShow: ns('held', ['f1']) })).toEqual({ job: 0, fees: 500 });
    expect(commissionEarned({ escrow, fees: [fee('f1', 1000)], noShow: ns('paid', ['f1']) })).toEqual({ job: 400, fees: 1000 });
    expect(commissionEarned({ escrow, fees: [fee('f1', 1000)], noShow: ns('returned', ['f1']) })).toEqual({ job: 0, fees: 0 });
  });
});
