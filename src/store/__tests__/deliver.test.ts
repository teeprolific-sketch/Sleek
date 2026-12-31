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

describe('Remove a trade picked by mistake', () => {
  it('an artisan can remove a trade and add it again; never while a job in that trade is open', () => {
    const r = S().register({ phone: '08031112288', name: 'Bayo Adewale', role: 'artisan', accountType: 'individual', email: 'bayo@example.com', city: 'Lagos', area: 'Yaba', dateOfBirth: '1990-01-01', authProvider: 'phone', consents: [] });
    expect(r).toMatchObject({ ok: true });
    const id = S().session.userId!;
    expect(S().chooseTrades(['plumber', 'barber'])).toMatchObject({ ok: true });
    const trades = () => S().artisans.find((a) => a.id === id)!.skills.map((k) => k.categoryId);
    expect(trades()).toEqual(['plumber', 'barber']);
    expect(S().removeTrade('barber')).toMatchObject({ ok: true });
    expect(trades()).toEqual(['plumber']);
    expect(S().removeTrade('barber')).toMatchObject({ ok: false });
    // Add it again: back as a fresh trade that needs its own proof.
    S().chooseTrades(['barber']);
    expect(S().artisans.find((a) => a.id === id)!.skills.find((k) => k.categoryId === 'barber')).toMatchObject({ status: 'not_started' });
    // An open job in that trade blocks removing it.
    useStore.setState((s) => ({ jobs: [...s.jobs, { ...s.jobs[0], id: 'job_open_plumb', artisanId: id, categoryId: 'plumber', status: 'funded' }] }));
    expect(S().removeTrade('plumber')).toMatchObject({ ok: false, error: expect.stringMatching(/open Plumber job/) });
  });
});
