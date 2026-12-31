jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { canWork, proGateOf, readyForWork } from '../../domain/activation';
import { STARTER_JOBS } from '../../domain/starter';
import type { TimeWindow } from '../../domain/types';
import { useStore } from '..';

const S = () => useStore.getState();
const as = (role: 'customer' | 'artisan', userId: string) => useStore.setState((s) => ({ session: { ...s.session, role, userId } }));

/** A weekday morning, `n` days ahead, within everyone's working hours. */
function slot(n: number, hour = 10): TimeWindow {
  const d = new Date(Date.now() + n * 86_400_000);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  d.setHours(hour, 0, 0, 0);
  return { start: d.toISOString(), end: new Date(d.getTime() + 2 * 3_600_000).toISOString() };
}

function signUp(role: 'customer' | 'artisan', phone: string, name: string) {
  const r = S().register({ phone, name, role, city: 'Lagos', area: 'Yaba', dateOfBirth: '1992-03-04', email: `${phone}@example.com`, ...(role === 'artisan' ? { accountType: 'individual' as const } : {}) });
  expect(r).toMatchObject({ ok: true });
  const id = S().session.userId!;
  if (role === 'customer') useStore.setState((s) => ({ customers: s.customers.map((c) => (c.id === id ? { ...c, addresses: [{ label: 'Home', line1: '4 Herbert Macaulay Way', area: 'Yaba', city: 'Lagos', state: 'Lagos' }] } : c)) }));
  else useStore.setState((s) => ({ artisans: s.artisans.map((a) => (a.id === id ? { ...a, phoneVerified: true, emailVerified: true } : a)) }));
  return id;
}

/** Customer books, artisan offers, customer agrees: the job uses a starter slot. */
function agree(customerId: string, artisanId: string, categoryId: string, w: TimeWindow) {
  as('customer', customerId);
  const j = S().createJob({ artisanId, categoryId, title: 'Help', description: 'Please help me with this job.', window: w, addressIndex: 0, issuePhotos: [] });
  if (!j.ok) return j;
  as('artisan', artisanId);
  S().acceptRequest(j.value);
  const offer = S().proposePrice(j.value, 15000);
  if (!offer.ok) return offer;
  as('customer', customerId);
  return S().acceptPrice(j.value);
}

const notes = (userId: string) => S().notifications.filter((n) => n.userId === userId).map((n) => n.title);

describe('first 2 jobs with just a face check', () => {
  it('customers: 2 bookings with no checks, then a face check (no ID card)', async () => {
    // No fee before work, so the chat (and the price) opens straight away.
    useStore.setState((s) => ({ artisans: s.artisans.map((a) => (a.id === 'art_tunde' ? { ...a, fees: {} } : a)) }));
    const cid = signUp('customer', '08036660001', 'Ife Adeyemi');
    for (let i = 0; i < STARTER_JOBS; i++) expect(agree(cid, 'art_tunde', 'mechanic', slot(3 + i, 9 + i * 3))).toEqual({ ok: true, value: undefined });
    expect(notes(cid)).toContain('Face check before your next booking');
    as('customer', cid);
    const third = S().createJob({ artisanId: 'art_tunde', categoryId: 'mechanic', title: 'Help', description: 'Please help me with this job.', window: slot(8), addressIndex: 0, issuePhotos: [] });
    expect(third.ok).toBe(false);
    expect(!third.ok && third.error).toMatch(/face check/i);
    expect((await S().completeLiveness(['f1', 'f2', 'f3', 'f4', 'f5'], ['blink', 'left', 'smile', 'q_day', 'q_colour'])).ok).toBe(true);
    const me = S().customers.find((c) => c.id === cid)!;
    expect(me.identity?.liveness).toBe('passed');
    expect(me.identity?.nin).not.toBe('passed'); // no ID card for customers
    expect(S().createJob({ artisanId: 'art_tunde', categoryId: 'mechanic', title: 'Help', description: 'Please help me with this job.', window: slot(8), addressIndex: 0, issuePhotos: [] }).ok).toBe(true);
  });

  it('artisans: face check + trades open the first 2 jobs; the 3rd needs ID, guarantor and skills', async () => {
    const aid = signUp('artisan', '08036660002', 'Sade Lawal');
    expect(S().setOnline(true).ok).toBe(false);
    expect((await S().completeLiveness(['f1', 'f2', 'f3', 'f4', 'f5'], ['blink', 'left', 'smile', 'q_day', 'q_colour'])).ok).toBe(true);
    expect(S().chooseTrades(['cleaner']).ok).toBe(true);
    expect(S().activateAccount().ok).toBe(true);
    const pro = () => S().artisans.find((a) => a.id === aid)!;
    expect(readyForWork(pro())).toBe(false); // no Sleek Verified badge yet
    expect(canWork(pro(), S().jobs)).toBe(true);
    expect(S().setOnline(true)).toEqual({ ok: true, value: undefined });

    const cid = signUp('customer', '08036660003', 'Uche Obi');
    useStore.setState((s) => ({ customers: s.customers.map((c) => (c.id === cid ? { ...c, identity: { nin: 'not_started', liveness: 'passed', faceMatch: 'not_started' } } : c)) }));
    for (let i = 0; i < STARTER_JOBS; i++) expect(agree(cid, aid, 'cleaner', slot(3, 9 + i * 4))).toMatchObject({ ok: true });
    expect(notes(aid)).toEqual(expect.arrayContaining(['Starter job 1 of 2', 'Finish your verification to take more jobs']));
    const g = proGateOf(pro(), S().jobs);
    expect(g).toMatchObject({ canWork: false, left: 0, verified: false });
    expect(g.todo).toEqual(expect.arrayContaining(['ID check', 'Guarantor', 'Skill verification']));

    as('customer', cid);
    const third = S().createJob({ artisanId: aid, categoryId: 'cleaner', title: 'Help', description: 'Please help me with this job.', window: slot(6), addressIndex: 0, issuePhotos: [] });
    expect(third.ok).toBe(false);
    as('artisan', aid);
    S().setOnline(false);
    const again = S().setOnline(true);
    expect(!again.ok && again.error).toMatch(/starter jobs/);
    // Withdrawals wait for the ID check.
    expect(!(await S().requestPayout(1000)).ok).toBe(true);
  });

  it('artisans: the ID is matched to the face check done first', async () => {
    const aid = signUp('artisan', '08036660004', 'Tayo Eze');
    expect((await S().completeLiveness(['f1', 'f2', 'f3', 'f4', 'f5'], ['blink', 'left', 'smile', 'q_day', 'q_colour'])).ok).toBe(true);
    const r = await S().verifyId({ idType: 'ng_nin', country: 'NG', number: '12345678901', name: 'Tayo Eze', docPhotoUri: 'doc-photo', capturedInApp: true });
    expect(r).toMatchObject({ ok: true });
    const id = S().artisans.find((a) => a.id === aid)!.identity;
    expect(id).toMatchObject({ nin: 'passed', liveness: 'passed', faceMatch: 'passed' });
  });
});
