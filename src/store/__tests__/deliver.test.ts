jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { useStore } from '..';

const S = () => useStore.getState();

describe('Deliver with Sleek: from your own account, no separate sign-up', () => {
  it('a customer starts delivering, shares their one ID check, and can switch back', () => {
    const r = S().register({ phone: '08031112299', name: 'Kemi Bello', role: 'customer', city: 'Lagos', area: 'Yaba', dateOfBirth: '1995-05-05', authProvider: 'phone', consents: [] });
    expect(r).toMatchObject({ ok: true });
    const me = S().session.userId!;
    const passed = { nin: 'passed', liveness: 'passed', faceMatch: 'passed', selfieRef: 'x' } as const;
    useStore.setState((s) => ({ customers: s.customers.map((c) => (c.id === me ? { ...c, identity: { ...passed } } : c)) }));

    const d = S().startDelivering();
    expect(d).toMatchObject({ ok: true });
    const rider = S().couriers.find((x) => x.ownerId === me)!;
    expect(rider).toBeDefined();
    expect(S().session).toMatchObject({ userId: rider.id, role: 'rider' });
    // Same person, same ID check: nothing to redo.
    expect(rider.identity).toMatchObject({ nin: 'passed', faceMatch: 'passed' });

    S().backToAccount();
    expect(S().session).toMatchObject({ userId: me, role: 'customer' });
    // Tapping again goes back to the same delivery profile, never a second one.
    S().startDelivering();
    expect(S().couriers.filter((x) => x.ownerId === me)).toHaveLength(1);
  });
});
