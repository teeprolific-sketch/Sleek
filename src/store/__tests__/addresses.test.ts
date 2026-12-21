jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { addressPoint } from '../../domain/arrival';
import { areaPoint } from '../../domain/geo';
import type { Job } from '../../domain/types';
import { useStore } from '..';

const S = () => useStore.getState();
const job = (id: string) => S().jobs.find((j) => j.id === id)!;
const patch = (id: string, p: Partial<Job>) => useStore.setState((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...p } : j)) }));
const as = (role: 'customer' | 'artisan', userId: string) => useStore.setState((s) => ({ session: { ...s.session, role, userId } }));
const amaka = () => S().customers.find((c) => c.id === 'cus_amaka')!;

describe('saved addresses and the door pin', () => {
  beforeEach(() => as('customer', 'cus_amaka'));

  it('adds, edits and removes addresses, keeping at least one', () => {
    const before = amaka().addresses.length;
    const r = S().saveAddress(null, { label: 'Mum’s place', line1: '3 Olonode Street', area: 'Yaba', city: 'Lagos', state: 'Lagos' });
    expect(r.ok).toBe(true);
    const i = r.ok ? r.value : -1;
    expect(amaka().addresses[i].label).toBe('Mum’s place');
    expect(S().saveAddress(null, { ...amaka().addresses[i] }).ok).toBe(false); // same name
    expect(S().saveAddress(i, { ...amaka().addresses[i], line1: '1' }).ok).toBe(false);
    expect(S().removeAddress(i).ok).toBe(true);
    expect(amaka().addresses.length).toBe(before);
    while (amaka().addresses.length > 1) S().removeAddress(amaka().addresses.length - 1);
    expect(S().removeAddress(0).ok).toBe(false);
  });

  it('artisans cannot save addresses', () => {
    as('artisan', job('job_demo_ac').artisanId);
    expect(S().saveAddress(null, { label: 'Shop', line1: '5 Herbert Macaulay Way', area: 'Yaba', city: 'Lagos', state: 'Lagos' }).ok).toBe(false);
  });

  it('pinning the door moves unpaid requests to the exact point; paid jobs keep theirs', () => {
    const i = amaka().addresses.findIndex((a) => a.line1 === job('job_demo_ac').address.line1 && a.label === job('job_demo_ac').address.label);
    expect(i).toBeGreaterThanOrEqual(0);
    const a = amaka().addresses[i];
    const [lat, lng] = areaPoint(a.area, a.city)!;
    expect(S().pinAddress(i, { lat: 9.07, lng: 7.49 }).ok).toBe(false); // wrong city
    expect(S().pinAddress(i, { lat: lat + 0.001, lng: lng + 0.001 }).ok).toBe(true);
    expect(amaka().addresses[i].lat).toBeCloseTo(lat + 0.001, 5);
    expect(job('job_demo_ac').address.lat).toBeCloseTo(lat + 0.001, 5); // requested: follows
    expect(addressPoint(job('job_demo_ac').address)!.exact).toBe(true);
    expect(job('job_demo_upcoming').address.lat).toBeUndefined(); // paid: unchanged
    // Changing the street clears the pin, because it would point at the old place.
    expect(S().saveAddress(i, { ...amaka().addresses[i], line1: '20 Alagomeji Street', lat: undefined, lng: undefined }).ok).toBe(true);
    expect(amaka().addresses[i].lat).toBeUndefined();
    expect(job('job_demo_ac').address.line1).toBe('20 Alagomeji Street');
  });

  it('can’t pay with the sign-up placeholder address', async () => {
    const j = job('job_demo_ac');
    patch(j.id, { address: { ...j.address, line1: 'Add your street address' }, status: 'price_agreed', pricePool: { ...j.pricePool, locked: { amount: 20_000, lockedAt: new Date().toISOString(), offerId: 'x' } } as Job['pricePool'] });
    const r = await S().fundEscrow(j.id, 'card');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/street address/);
  });
});

describe('running late', () => {
  it('the customer asks once; the artisan is told and waits longer', () => {
    const j = S().jobs.find((x) => x.status === 'funded' && x.arrival && !x.arrival.clearedAt)!;
    patch(j.id, { window: { start: new Date(Date.now() + 20 * 60_000).toISOString(), end: new Date(Date.now() + 3 * 3_600_000).toISOString() } });
    as('artisan', j.artisanId);
    expect(S().runningLate(j.id, 15).ok).toBe(false);
    as('customer', j.customerId);
    expect(S().runningLate(j.id, 20).ok).toBe(false);
    expect(S().runningLate(j.id, 30).ok).toBe(true);
    expect(job(j.id).arrival!.late!.minutes).toBe(30);
    expect(S().runningLate(j.id, 15).ok).toBe(false);
    expect(S().notifications.some((n) => n.userId === j.artisanId && n.title === 'Customer running late')).toBe(true);
    expect(job(j.id).timeline.some((t) => t.label.includes('running late'))).toBe(true);
  });
});
