jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import type { Job } from '../../domain/types';
import { canFund } from '../../domain/escrow';
import { setAdminActor, useStore } from '..';

const S = () => useStore.getState();
const as = (role: 'customer' | 'artisan', userId: string) => useStore.setState((s) => ({ session: { ...s.session, role, userId } }));

describe('money actions run once at a time', () => {
  it('a double tap on Withdraw pays out once', async () => {
    const a = S().artisans.find((x) => x.payoutAccount?.verified && S().ledger.filter((l) => l.artisanId === x.id).reduce((t, l) => t + l.amount, 0) >= 3000)!;
    expect(a).toBeTruthy();
    as('artisan', a.id);
    const before = S().payouts.length;
    const [r1, r2] = await Promise.all([S().requestPayout(1000), S().requestPayout(1000)]);
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.error).toMatch(/Already in progress/);
    expect(S().payouts.length).toBe(before + 1);
    // Once the first one finishes, a new withdrawal works again.
    expect((await S().requestPayout(1000)).ok).toBe(true);
  });

  it('a double tap on Pay into Sleek Protect Pay charges once', async () => {
    const src = S().jobs.find((x) => x.status === 'funded')!;
    const start = Date.now() + 40 * 86_400_000;
    const j: Job = { ...src, id: 'job_dbl', status: 'price_agreed' as const, escrow: { ...src.escrow, state: 'none' as const, amount: 0 }, pricePool: { ...src.pricePool, locked: { amount: src.escrow.amount || 20000, lockedAt: new Date().toISOString(), offerId: 'off_dbl' } }, window: { start: new Date(start).toISOString(), end: new Date(start + 2 * 3_600_000).toISOString() }, arrival: undefined, payPlan: undefined };
    useStore.setState((s) => ({ jobs: [j, ...s.jobs] }));
    expect(canFund(j)).toBe(true);
    as('customer', j.customerId);
    const [r1, r2] = await Promise.all([S().fundEscrow(j.id, 'card'), S().fundEscrow(j.id, 'card')]);
    expect([r1.ok, r2.ok].filter(Boolean).length).toBe(1);
    expect([r1, r2].some((r) => !r.ok && /Already in progress/.test(r.error))).toBe(true);
  });
});

describe('disputes and Sleek refunds', () => {
  it('only the artisan answers a dispute, once', () => {
    const j = S().jobs.find((x) => x.escrow.state === 'held' && !x.payPlan && x.status === 'funded')!;
    as('customer', j.customerId);
    useStore.setState((s) => ({ jobs: s.jobs.map((x) => (x.id === j.id ? { ...x, status: 'in_progress' } : x)) }));
    const o = S().openDispute(j.id, 'poor_quality' as never, 'The artisan left before finishing the job.', []);
    expect(o.ok).toBe(true);
    const d = S().disputes.find((x) => x.id === (o.ok ? o.value : ''))!;
    expect(S().respondDispute(d.id, 'The artisan never finished the work.').ok).toBe(false);
    as('artisan', j.artisanId);
    expect(S().respondDispute(d.id, 'I finished the work. Photos are in the chat.').ok).toBe(true);
    expect(S().respondDispute(d.id, 'Changing my story completely now.').ok).toBe(false);
  });

  it('a dispute on a pay-in-parts job settles the protected part', () => {
    const j = S().jobs.find((x) => x.payPlan?.parts.some((p) => p.status === 'held'))!;
    expect(j).toBeTruthy();
    as('customer', j.customerId);
    useStore.setState((s) => ({ jobs: s.jobs.map((x) => (x.id === j.id ? { ...x, status: 'in_progress' } : x)) }));
    const o = S().openDispute(j.id, 'poor_quality' as never, 'The tiles are cracked in two rooms already.', []);
    expect(o.ok).toBe(true);
    setAdminActor({ id: 'adm_test', name: 'Test Support' } as never);
    expect(S().resolveDispute(o.ok ? o.value : '', 'split', 7, 'Half the stage was done well, half was not.').ok).toBe(true);
    const after = S().jobs.find((x) => x.id === j.id)!;
    expect(after.payPlan!.parts.some((p) => p.status === 'held')).toBe(false);
    expect(after.escrow.refundedToCustomer).toBe(0); // share was clamped to 1, not 7
    setAdminActor(null as never);
  });

  it('a full refund by Sleek also refunds a protected fee', () => {
    const j = S().jobs.find((x) => (x.escrow.state === 'held' || x.escrow.state === 'frozen'))!;
    useStore.setState((s) => ({ jobs: s.jobs.map((x) => (x.id === j.id ? { ...x, fees: [{ id: 'fee_t', type: 'inspection', amount: 7500, status: 'held', paidAt: new Date().toISOString(), reference: 'FEE_t' } as never] } : x)) }));
    setAdminActor({ id: 'adm_test', name: 'Test Support' } as never);
    expect(S().adminRefundJob(j.id, 'Artisan left the trade').ok).toBe(true);
    const f = S().jobs.find((x) => x.id === j.id)!.fees!.find((x) => x.id === 'fee_t')!;
    expect(f.status).toBe('refunded');
    setAdminActor(null as never);
  });
});

describe('under-18 professional: more time stays before 7pm', () => {
  it('asks are capped at 7pm, and the customer is never told the age', () => {
    const src = S().jobs.find((x) => x.status === 'funded')!;
    const day = new Date(Date.now() + 60 * 86_400_000);
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 16).getTime();
    const j: Job = { ...src, id: 'job_teen', status: 'in_progress', window: { start: new Date(start).toISOString(), end: new Date(start + 2 * 3_600_000).toISOString() }, extensions: [] };
    const teenDob = `${new Date().getFullYear() - 17}-01-01`;
    useStore.setState((s) => ({ jobs: [j, ...s.jobs], artisans: s.artisans.map((a) => (a.id === j.artisanId ? { ...a, dateOfBirth: teenDob } : a)) }));
    as('artisan', j.artisanId);
    const tooLate = S().requestExtension(j.id, 90, 'Need a spare part');
    expect(tooLate.ok).toBe(false);
    if (!tooLate.ok) expect(tooLate.error).toMatch(/7pm/);
    expect(S().requestExtension(j.id, 60, 'Need a spare part').ok).toBe(true);
    // A request already waiting past 7pm (e.g. made before the date of birth was on record) can't be approved.
    useStore.setState((s) => ({ jobs: s.jobs.map((x) => (x.id === j.id ? { ...x, extensions: [{ ...x.extensions![0], extraMinutes: 120, newEnd: new Date(start + 4 * 3_600_000).toISOString() }] } : x)) }));
    as('customer', j.customerId);
    const r = S().decideExtension(j.id, true);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/finishes by 7pm/);
    if (!r.ok) expect(r.error).not.toMatch(/18/);
    expect(S().decideExtension(j.id, false).ok).toBe(true);
  });
});
