jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { readyForWork } from '../../domain/activation';
import { useStore } from '..';

describe('store v19 → v20 (face-first checks)', () => {
  it('keeps ID-verified customers able to book and demo teams and agencies Sleek Verified', () => {
    const fresh = useStore.getState();
    const old = {
      ...fresh,
      customers: fresh.customers.map((c) => (c.id === 'cus_amaka' ? { ...c, identity: { ...c.identity!, liveness: 'not_started' as const } } : c)),
      artisans: fresh.artisans.map((a) => (a.accountType !== 'individual' ? { ...a, business: undefined } : a)),
    };
    const migrate = useStore.persist.getOptions().migrate!;
    const next = migrate(old, 19) as ReturnType<typeof useStore.getState>;
    expect(next.customers.find((c) => c.id === 'cus_amaka')!.identity!.liveness).toBe('passed');
    for (const id of ['art_buildpro', 'art_homecare', 'art_eventhub']) expect(readyForWork(next.artisans.find((a) => a.id === id)!)).toBe(true);
    expect(next.artisans.length).toBe(old.artisans.length);
  });
});
