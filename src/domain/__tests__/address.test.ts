import { addressFollowsSaved, addressProblem, isPlaceholderAddress, pinProblem, PLACEHOLDER_LINE } from '../address';
import { LATE_OPTIONS, newArrival, noShowReadyAt, runningLateProblem } from '../arrival';
import { areaPoint } from '../geo';
import type { Address, Job } from '../types';

const home: Address = { label: 'Home', line1: '14 Alagomeji Street', area: 'Yaba', city: 'Lagos', state: 'Lagos' };

describe('saved addresses', () => {
  it('checks the label, street and place', () => {
    expect(addressProblem(home)).toBeNull();
    expect(addressProblem({ ...home, label: 'H' })).toBeTruthy();
    expect(addressProblem({ ...home, line1: '12' })).toBeTruthy();
    expect(addressProblem({ ...home, line1: PLACEHOLDER_LINE })).toBeTruthy();
    expect(addressProblem({ ...home, area: '' })).toBeTruthy();
    expect(addressProblem({ ...home, landmark: 'x'.repeat(81) })).toBeTruthy();
    // Names must be different, ignoring case.
    expect(addressProblem({ ...home, label: 'home' }, [home])).toBeTruthy();
    expect(addressProblem({ ...home, label: 'Office' }, [home])).toBeNull();
  });

  it('knows the sign-up placeholder', () => {
    expect(isPlaceholderAddress({ ...home, line1: PLACEHOLDER_LINE })).toBe(true);
    expect(isPlaceholderAddress({ ...home, line1: '  ' })).toBe(true);
    expect(isPlaceholderAddress(home)).toBe(false);
  });

  it('a pin must be near the chosen area', () => {
    const [lat, lng] = areaPoint('Yaba', 'Lagos')!;
    expect(pinProblem(home, { lat: lat + 0.003, lng: lng - 0.002 })).toBeNull();
    expect(pinProblem(home, { lat: 9.07, lng: 7.49 })).toBeTruthy(); // Abuja
    expect(pinProblem(home, { lat: 51.5, lng: -0.12 })).toBeTruthy(); // London
    expect(pinProblem(home, { lat: NaN, lng: 3.4 })).toBeTruthy();
  });

  it('only unpaid requests follow an edited address', () => {
    expect(addressFollowsSaved({ status: 'requested' } as Job)).toBe(true);
    expect(addressFollowsSaved({ status: 'price_agreed' } as Job)).toBe(true);
    expect(addressFollowsSaved({ status: 'funded' } as Job)).toBe(false);
    expect(addressFollowsSaved({ status: 'completed' } as Job)).toBe(false);
  });
});

describe('running late', () => {
  const now = Date.parse('2026-12-21T10:00:00Z');
  const job = (p: Partial<Job> = {}) => ({ status: 'funded', window: { start: new Date(now + 30 * 60_000).toISOString(), end: new Date(now + 3 * 3_600_000).toISOString() }, arrival: newArrival('me'), ...p }) as unknown as Job;

  it('15 or 30 minutes, once, from 2 hours before', () => {
    expect(LATE_OPTIONS).toEqual([15, 30]);
    expect(runningLateProblem(job(), 15, now)).toBeNull();
    expect(runningLateProblem(job(), 30, now)).toBeNull();
    expect(runningLateProblem(job(), 45, now)).toBeTruthy();
    expect(runningLateProblem(job(), 15, now - 3 * 3_600_000)).toBeTruthy();
    expect(runningLateProblem(job({ arrival: { ...newArrival('me'), late: { minutes: 15, at: new Date(now).toISOString() } } }), 15, now)).toBeTruthy();
    expect(runningLateProblem(job({ status: 'requested' }), 15, now)).toBeTruthy();
    expect(runningLateProblem(job({ arrival: { ...newArrival('me'), clearedAt: new Date(now).toISOString() } }), 15, now)).toBeTruthy();
  });

  it('adds the minutes to the wait at the door, and not after the wait ended', () => {
    const nobodyAt = new Date(now + 30 * 60_000).toISOString();
    const waiting = job({ arrival: { ...newArrival('me'), nobodyAt } });
    const ready = noShowReadyAt(waiting)!;
    expect(noShowReadyAt(job({ arrival: { ...newArrival('me'), nobodyAt, late: { minutes: 30, at: nobodyAt } } }))).toBe(ready + 30 * 60_000);
    expect(runningLateProblem(waiting, 15, ready + 1)).toBeTruthy();
    expect(runningLateProblem(waiting, 15, ready - 60_000)).toBeNull();
  });
});
