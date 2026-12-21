jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { addressPoint, newArrival } from '../../domain/arrival';
import type { Job } from '../../domain/types';
import { setAdminActor, useStore } from '..';

const S = () => useStore.getState();
const job = (id: string) => S().jobs.find((j) => j.id === id)!;
const patch = (id: string, p: Partial<Job>) => useStore.setState((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...p } : j)) }));
const as = (role: 'customer' | 'artisan', userId: string) => useStore.setState((s) => ({ session: { ...s.session, role, userId } }));
const due = (id: string) => patch(id, { window: { start: new Date(Date.now() + 20 * 60_000).toISOString(), end: new Date(Date.now() + 3 * 3_600_000).toISOString() } });
const atDoor = (id: string) => {
  const p = addressPoint(job(id).address)!.point;
  return { lat: p[0] + 0.0002, lng: p[1] + 0.0002 };
};

describe('arrival check: door code, selfie, support alerts, no-show and appeal', () => {
  const funded = () => S().jobs.filter((j) => j.status === 'funded' && j.escrow.state === 'held');

  it('paid jobs have a door code', () => {
    expect(funded().length).toBeGreaterThanOrEqual(2);
    for (const j of funded()) expect(j.arrival?.code).toMatch(/^\d{4}$/);
  });

  it('someone else meets the artisan: code by SMS, selfie, 3 wrong codes then the right one, then work starts', async () => {
    const j = funded()[0];
    due(j.id);
    as('customer', j.customerId);
    expect(S().setMeetPlan(j.id, 'someone', { name: 'M', phone: '1' }).ok).toBe(false);
    expect(S().setMeetPlan(j.id, 'someone', { name: 'Mama Ngozi', phone: '0803 123 4567' }).ok).toBe(true);
    expect(S().providerLog.some((p) => p.action === 'door_code' && p.summary.includes('Mama Ngozi'))).toBe(true);
    as('artisan', j.artisanId);
    expect(S().startJob(j.id).ok).toBe(false);
    expect(S().arriveAtJob(j.id, { lat: 9.07, lng: 7.49 }).ok).toBe(false); // Abuja, not the address
    expect(S().arriveAtJob(j.id, atDoor(j.id)).ok).toBe(true);
    expect(S().enterDoorCode(j.id, '0000').ok).toBe(false); // selfie first
    const sf = await S().arrivalSelfie(j.id, 'file:///me.jpg');
    expect(sf.ok && sf.value.passed).toBe(true);
    const code = job(j.id).arrival!.code;
    const wrong = code === '5937' ? '5938' : '5937';
    for (let i = 0; i < 3; i++) expect(S().enterDoorCode(j.id, wrong).ok).toBe(false);
    expect(job(j.id).arrival!.lockedAt).toBeUndefined();
    expect(S().enterDoorCode(j.id, code).ok).toBe(true);
    expect(job(j.id).arrival!.clearedBy).toBe('code');
    expect(S().startJob(j.id).ok).toBe(true);
    expect(job(j.id).status).toBe('in_progress');
  });

  it('a face that doesn’t match twice, or 4 wrong codes, blocks the start and alerts support', async () => {
    const j = funded()[0];
    due(j.id);
    as('artisan', j.artisanId);
    expect(S().arriveAtJob(j.id, atDoor(j.id)).ok).toBe(true);
    await S().arrivalSelfie(j.id, 'demo-notme-1');
    expect(job(j.id).arrival!.lockedAt).toBeUndefined();
    await S().arrivalSelfie(j.id, 'demo-notme-2');
    expect(job(j.id).arrival!.lockReason).toBe('face');
    const alert = S().safetyAlerts.find((a) => a.id === job(j.id).arrival!.alertId)!;
    expect(alert.kind).toBe('arrival_check');
    expect(alert.status).toBe('open');
    expect(S().notifications.some((n) => n.userId === S().admins[0].id && n.title.includes('Arrival check failed'))).toBe(true);
    expect(S().startJob(j.id).ok).toBe(false);
    // Only Sleek staff can unblock it.
    expect(S().adminArrival(j.id, 'new_code', 'Called both').ok).toBe(false);
    setAdminActor({ id: 'adm_test', name: 'Test Support' } as never);
    const oldCode = job(j.id).arrival!.code;
    expect(S().adminArrival(j.id, 'new_code', 'Called both, poor light at the gate').ok).toBe(true);
    expect(job(j.id).arrival!.lockedAt).toBeUndefined();
    expect(job(j.id).arrival!.selfie).toBeUndefined(); // must retake
    expect(job(j.id).arrival!.code).not.toBe(oldCode);
    await S().arrivalSelfie(j.id, 'file:///me-again.jpg');
    const code = job(j.id).arrival!.code;
    const wrong = code === '5937' ? '5938' : '5937';
    for (let i = 0; i < 4; i++) S().enterDoorCode(j.id, wrong);
    expect(job(j.id).arrival!.lockReason).toBe('codes');
    expect(S().enterDoorCode(j.id, code).ok).toBe(false); // locked, even with the right code
    expect(S().adminArrival(j.id, 'let_start', 'Spoke to both, face matches the ID').ok).toBe(true);
    expect(job(j.id).arrival!.clearedBy).toBe('support');
    expect(S().safetyAlerts.find((a) => a.id === job(j.id).arrival!.alertId)?.status).toBe('resolved');
    setAdminActor(null as never);
    expect(S().startJob(j.id).ok).toBe(true);
  });

  it('nobody home: the customer lets them start from their phone, or says it’s not them', async () => {
    const j = S().jobs.find((x) => x.status === 'in_progress')!;
    patch(j.id, { status: 'funded', startedAt: undefined, arrival: newArrival('remote') });
    due(j.id);
    as('artisan', j.artisanId);
    S().arriveAtJob(j.id, atDoor(j.id));
    await S().arrivalSelfie(j.id, 'file:///me.jpg');
    expect(S().enterDoorCode(j.id, '1234').ok).toBe(false); // no code: the customer decides
    as('customer', j.customerId);
    expect(S().confirmArrival(j.id, true).ok).toBe(true);
    expect(job(j.id).arrival!.clearedBy).toBe('customer');
    // Same again, but it isn't them.
    patch(j.id, { arrival: newArrival('remote') });
    as('artisan', j.artisanId);
    S().arriveAtJob(j.id, atDoor(j.id));
    await S().arrivalSelfie(j.id, 'file:///me.jpg');
    as('customer', j.customerId);
    expect(S().confirmArrival(j.id, false).ok).toBe(true);
    expect(job(j.id).arrival!.lockReason).toBe('not_them');
  });

  it('nobody comes: after 30 minutes the whole fee and a trip payment go to the artisan; the customer appeals and Sleek reverses it', async () => {
    const j = S().jobs.find((x) => x.status === 'funded' && x.arrival?.lockReason === 'not_them')!;
    const price = j.pricePool.locked!.amount;
    const held = 40_000;
    patch(j.id, {
      arrival: newArrival('me'),
      escrow: { ...j.escrow, state: 'held', amount: held },
      fees: [{ id: 'fee_t', type: 'booking', amount: 5_000, status: 'held', upfront: true, pool: { offers: [] } as never, paidAt: new Date().toISOString(), engagedAt: new Date().toISOString() }],
    });
    as('artisan', j.artisanId);
    S().arriveAtJob(j.id, atDoor(j.id));
    await S().arrivalSelfie(j.id, 'file:///me.jpg');
    expect(S().reportNobodyHere(j.id).ok).toBe(true);
    expect(S().closeNoShow(j.id).ok).toBe(false); // must wait 30 minutes
    // 31 minutes pass; the artisan came early, so the wait still runs from the booked time.
    patch(j.id, { arrival: { ...job(j.id).arrival!, nobodyAt: new Date(Date.now() - 31 * 60_000).toISOString() } });
    expect(S().closeNoShow(j.id).ok).toBe(false);
    patch(j.id, { window: { start: new Date(Date.now() - 31 * 60_000).toISOString(), end: new Date(Date.now() + 2 * 3_600_000).toISOString() } });
    S().tick();
    expect(S().notifications.some((n) => n.userId === j.artisanId && n.title === 'You can close it as a no-show')).toBe(true);
    expect(S().closeNoShow(j.id).ok).toBe(true);
    const n = job(j.id).noShow!;
    expect(job(j.id).status).toBe('cancelled');
    expect(n.feeToArtisan).toBe(5_000); // the whole booking fee
    expect(n.tripToArtisan).toBe(Math.min(held, Math.round(price * 0.1)));
    expect(n.refunded).toBe(held - n.tripToArtisan);
    expect(job(j.id).fees![0].status).toBe('released');
    // The money is held for the 14-day appeal window: nothing in the artisan's earnings yet.
    expect(n.payout).toMatchObject({ status: 'held', amount: n.artisanNet, feeIds: ['fee_t'] });
    expect(new Date(n.payout!.releaseAt).getTime() - new Date(n.at).getTime()).toBe(14 * 86_400_000);
    expect(S().ledger.filter((l) => l.jobId === j.id)).toHaveLength(0);
    // The customer appeals.
    as('customer', j.customerId);
    expect(S().appealNoShow(j.id, 'too short', []).ok).toBe(false);
    expect(S().appealNoShow(j.id, 'I was home all afternoon and nobody knocked at the gate.', []).ok).toBe(true);
    expect(S().appealNoShow(j.id, 'Again, I was home all afternoon and nobody knocked.', []).ok).toBe(false);
    setAdminActor({ id: 'adm_test', name: 'Test Support' } as never);
    expect(S().adminDecideNoShowAppeal(j.id, 'reversed', 'short').ok).toBe(false);
    expect(S().adminDecideNoShowAppeal(j.id, 'reversed', 'The gateman’s log shows nobody came to the gate.').ok).toBe(true);
    setAdminActor(null as never);
    expect(job(j.id).noShow!.appeal!.returned).toBe(n.feeToArtisan + n.tripToArtisan);
    // Nothing was paid out, so nothing comes out of the artisan's earnings: the held money goes back.
    expect(S().ledger.filter((l) => l.jobId === j.id)).toHaveLength(0);
    expect(job(j.id).noShow!.payout!.status).toBe('returned');
    S().tick(Date.now() + 15 * 86_400_000);
    expect(S().ledger.filter((l) => l.jobId === j.id)).toHaveLength(0);
  });

  it('held no-show money: paid after 14 days, waits while an appeal is open, paid at once when the appeal fails', () => {
    const src = S().jobs.find((x) => x.status === 'cancelled')!;
    const at = new Date(Date.now() - 15 * 86_400_000).toISOString();
    const held = (id: string) => ({ ...src, id, noShow: { at, waitedFrom: at, feeToArtisan: 5_000, tripToArtisan: 2_000, artisanNet: 5_600, refunded: 18_000, payout: { amount: 5_600, status: 'held' as const, releaseAt: new Date(Date.now() - 86_400_000).toISOString(), feeIds: [] } } });
    useStore.setState((s) => ({ jobs: [held('job_ns_a'), { ...held('job_ns_b'), noShow: { ...held('job_ns_b').noShow, appeal: { text: 'I was home all day.', evidence: [], at, status: 'open' as const } } }, ...s.jobs] }));
    const paid = (id: string) => S().ledger.filter((l) => l.jobId === id && l.type === 'no_show_payout').reduce((t, l) => t + l.amount, 0);
    S().tick();
    expect(paid('job_ns_a')).toBe(5_600);
    expect(job('job_ns_a').noShow!.payout!.status).toBe('paid');
    S().tick();
    expect(paid('job_ns_a')).toBe(5_600); // only once
    expect(paid('job_ns_b')).toBe(0); // the appeal is still open
    setAdminActor({ id: 'adm_test', name: 'Test Support' } as never);
    expect(S().adminDecideNoShowAppeal('job_ns_b', 'upheld', 'The check-in and selfie show the artisan waited at the gate.').ok).toBe(true);
    setAdminActor(null as never);
    expect(paid('job_ns_b')).toBe(5_600);
    expect(S().ledger.some((l) => l.jobId === 'job_ns_b' && l.type === 'no_show_reversal')).toBe(false);
  });
});
