jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.setTimeout(30_000);
import { canWork, proGateOf, readyForWork } from '../../domain/activation';
import { STARTER_TRANSACTIONS } from '../../domain/starter';
import type { TimeWindow } from '../../domain/types';
import { setAdminActor, useStore } from '..';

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

const FRAMES = ['f1', 'f2', 'f3', 'f4', 'f5'];
const CHALLENGES = ['blink', 'left', 'smile', 'q_day', 'q_colour'] as never;
const book = (customerId: string, artisanId: string, categoryId: string, w: TimeWindow) => {
  as('customer', customerId);
  return S().createJob({ artisanId, categoryId, title: 'Help', description: 'Please help me with this job.', window: w, addressIndex: 0, issuePhotos: [] });
};
/** Sleek team approves the skill from the admin console. */
function approve(artisanId: string, categoryId: string) {
  setAdminActor({ id: 'adm_test', name: 'Test Reviewer' } as never);
  try {
    expect(S().reviewSkill({ artisanId, categoryId, decision: 'approved', note: 'Face shows, real work.' })).toMatchObject({ ok: true });
  } finally {
    setAdminActor(null as never);
  }
}

describe('face first; proof of work approved before the first job; ID after the first transaction', () => {
  it('customers: a face check before the first booking (no ID card)', async () => {
    // No fee before work, so the chat (and the price) opens straight away.
    useStore.setState((s) => ({ artisans: s.artisans.map((a) => (a.id === 'art_tunde' ? { ...a, fees: {} } : a)) }));
    const cid = signUp('customer', '08036660001', 'Ife Adeyemi');
    const first = book(cid, 'art_tunde', 'mechanic', slot(3));
    expect(first.ok).toBe(false);
    expect(!first.ok && first.error).toMatch(/face check/i);
    expect((await S().completeLiveness(FRAMES, CHALLENGES)).ok).toBe(true);
    const me = S().customers.find((c) => c.id === cid)!;
    expect(me.identity?.liveness).toBe('passed');
    expect(me.identity?.nin).not.toBe('passed'); // no ID card for customers
    for (let i = 0; i < 3; i++) expect(agree(cid, 'art_tunde', 'mechanic', slot(3 + i, 9 + i * 3))).toEqual({ ok: true, value: undefined });
  });

  it('artisans: no job until the Sleek team approves a video of their work, face showing', async () => {
    const aid = signUp('artisan', '08036660002', 'Sade Lawal');
    expect(S().setOnline(true).ok).toBe(false);
    expect((await S().completeLiveness(FRAMES, CHALLENGES)).ok).toBe(true);
    expect(S().chooseTrades(['cleaner']).ok).toBe(true);
    // Face check + trades are not enough any more.
    expect(S().activateAccount().ok).toBe(false);
    const pro = () => S().artisans.find((a) => a.id === aid)!;
    expect(canWork(pro(), S().jobs)).toBe(false);
    // A video with no face is refused straight away.
    const noFace = await S().submitSkillVideo({ categoryId: 'cleaner', uri: 'phone-video', durationSec: 0, uploaded: true });
    expect(noFace.ok).toBe(false);
    expect(!noFace.ok && noFace.error).toMatch(/face/i);
    // A posted video (from the phone) with the face showing goes to the Sleek team.
    expect(await S().submitSkillVideo({ categoryId: 'cleaner', uri: 'phone-video-2', durationSec: 45, uploaded: true })).toMatchObject({ ok: true, value: 'in_review' });
    expect(pro().skills.find((k) => k.categoryId === 'cleaner')?.video?.recordedInApp).toBe(false);
    expect(canWork(pro(), S().jobs)).toBe(false);
    approve(aid, 'cleaner');
    // Approval opens the account: the first job can start.
    expect(pro().activatedAt).toBeTruthy();
    expect(readyForWork(pro())).toBe(false); // no Sleek Verified badge yet
    expect(proGateOf(pro(), S().jobs)).toMatchObject({ canWork: true, left: STARTER_TRANSACTIONS, verified: false });
    as('artisan', aid);
    expect(S().setOnline(true)).toEqual({ ok: true, value: undefined });
  });

  it('artisans: after the first job, the ID check (with guarantor) before anything new', async () => {
    const aid = signUp('artisan', '08036660005', 'Bisi Okon');
    await S().completeLiveness(FRAMES, CHALLENGES);
    S().chooseTrades(['cleaner']);
    await S().submitSkillVideo({ categoryId: 'cleaner', uri: 'live-video', durationSec: 60 });
    approve(aid, 'cleaner');
    as('artisan', aid);
    expect(S().setOnline(true).ok).toBe(true);
    const pro = () => S().artisans.find((a) => a.id === aid)!;
    const cid = signUp('customer', '08036660003', 'Uche Obi');
    useStore.setState((s) => ({ customers: s.customers.map((c) => (c.id === cid ? { ...c, identity: { nin: 'not_started', liveness: 'passed', faceMatch: 'not_started' } } : c)) }));
    expect(agree(cid, aid, 'cleaner', slot(3, 9))).toMatchObject({ ok: true });
    expect(notes(aid)).toContain('Do your ID check next');
    const g = proGateOf(pro(), S().jobs);
    expect(g).toMatchObject({ canWork: false, left: 0, verified: false });
    expect(g.todo).toEqual(expect.arrayContaining(['ID check', 'Guarantor']));
    expect(g.todo).not.toContain('Proof of work');

    const second = book(cid, aid, 'cleaner', slot(6));
    expect(second.ok).toBe(false);
    as('artisan', aid);
    S().setOnline(false);
    const again = S().setOnline(true);
    expect(!again.ok && again.error).toMatch(/first transaction/);
    // No new listing on Sleek Services either.
    expect(S().openShop().ok).toBe(true);
    const listing = S().addProduct({ kind: 'product', name: 'Mop and bucket', group: 'Cleaning', price: 5000, unit: 'each', description: 'Strong mop and bucket set.', stock: 3, photo: 'mop-photo' });
    expect(!listing.ok && listing.error).toMatch(/ID/);
    // Withdrawals wait for the ID check.
    expect(!(await S().requestPayout(1000)).ok).toBe(true);
  });

  it('listing on Sleek Services needs the ID; one ID check counts everywhere', async () => {
    const aid = signUp('artisan', '08036660006', 'Kemi Ade');
    await S().completeLiveness(FRAMES, CHALLENGES);
    S().chooseTrades(['cleaner']);
    await S().submitSkillVideo({ categoryId: 'cleaner', uri: 'live-video-3', durationSec: 60 });
    approve(aid, 'cleaner');
    as('artisan', aid);
    expect(S().openShop().ok).toBe(true);
    const item = { kind: 'product' as const, name: 'Mop and bucket', group: 'Cleaning', price: 5000, unit: 'each', description: 'Strong mop and bucket set.', stock: 3, photo: 'mop-photo' };
    const noId = S().addProduct(item);
    expect(!noId.ok && noId.error).toMatch(/Verify your ID to list/);
    // The ID, matched to the face check done at the start, is the same one for jobs and the shop.
    expect(await S().verifyId({ idType: 'ng_nin', country: 'NG', number: '12345678906', name: 'Kemi Ade', docPhotoUri: 'doc-photo', capturedInApp: true })).toMatchObject({ ok: true });
    const pro = () => S().artisans.find((a) => a.id === aid)!;
    expect(S().sellers.find((x) => x.ownerId === aid)?.identity.faceMatch).toBe('passed');
    expect(proGateOf(pro(), S().jobs).todo).not.toContain('ID check');
    expect(S().addProduct(item).ok).toBe(true);
    // The listing was their first transaction: the guarantor comes before anything new.
    expect(pro().listingsMade).toBe(1);
    expect(proGateOf(pro(), S().jobs)).toMatchObject({ canWork: false, left: 0 });
    expect(S().addProduct({ ...item, name: 'Second listing' }).ok).toBe(false);
  });

  it('customers can list once their ID is checked (face check first, then the ID)', async () => {
    const cid = signUp('customer', '08036660008', 'Funmi Bello');
    await S().completeLiveness(FRAMES, CHALLENGES);
    expect(S().openShop().ok).toBe(true);
    const item = { kind: 'product' as const, name: 'Party chairs', group: 'Events', price: 3000, unit: 'each', description: 'Plastic party chairs for hire.', stock: 20, photo: 'chairs-photo' };
    expect(S().addProduct(item).ok).toBe(false);
    expect(await S().verifyId({ idType: 'ng_nin', country: 'NG', number: '12345678907', name: 'Funmi Bello', docPhotoUri: 'doc-photo', capturedInApp: true })).toMatchObject({ ok: true });
    expect(S().customers.find((c) => c.id === cid)?.identity).toMatchObject({ nin: 'passed', faceMatch: 'passed' });
    expect(S().addProduct(item).ok).toBe(true);
    expect(S().addProduct({ ...item, name: 'Party tables' }).ok).toBe(true);
    // Every listing needs a photo of the item, and it shows in the shop.
    const noPhoto = S().addProduct({ ...item, name: 'Party fans', photo: undefined });
    expect(!noPhoto.ok && noPhoto.error).toMatch(/photo/);
    expect(S().products.find((x) => x.name === 'Party tables')?.photo).toBe('chairs-photo');
  });

  it('artisans: the ID is matched to the face check done first', async () => {
    const aid = signUp('artisan', '08036660004', 'Tayo Eze');
    expect((await S().completeLiveness(FRAMES, CHALLENGES)).ok).toBe(true);
    const r = await S().verifyId({ idType: 'ng_nin', country: 'NG', number: '12345678901', name: 'Tayo Eze', docPhotoUri: 'doc-photo', capturedInApp: true });
    expect(r).toMatchObject({ ok: true });
    const id = S().artisans.find((a) => a.id === aid)!.identity;
    expect(id).toMatchObject({ nin: 'passed', liveness: 'passed', faceMatch: 'passed' });
  });
});
