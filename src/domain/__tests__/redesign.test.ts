import { seedArtisans } from '../../data/seed';
import { PACKAGES } from '../../data/showcase';
import { customerVerifyOffer, MAX_FAMILY_MEMBERS, paidCompletedJobs } from '../customerTrust';
import { cheapestMatch, matchMaterials, matchedTotal } from '../materialsMatch';
import type { Customer, Job, ServiceItem } from '../types';
import { checkSkillPhotos, MIN_SKILL_PHOTOS, pickQuestions } from '../verification';


const item = (id: string, name: string, price: number, extra: Partial<ServiceItem> = {}): ServiceItem => ({ id, kind: 'product', name, group: 'Parts', icon: 'cube', price, unit: 'each', description: name, vendor: 'V', vendorArea: 'Yaba', stock: 5, relatedCategoryIds: [], status: 'live', ...extra });

describe('Sleek AI materials matcher', () => {
  const items = [item('a', 'Brake pads (front)', 18000), item('b', 'Brake pads front set', 14500), item('c', 'Engine oil 4L', 22000), item('d', 'Brake pads premium', 9000, { stock: 0 })];
  it('picks the cheapest in-stock match', () => {
    expect(cheapestMatch('brake pads', 2, items).item?.id).toBe('b');
  });
  it('leaves unknown items unmatched and totals the rest', () => {
    const m = matchMaterials([{ name: 'brake pads', qty: 2 }, { name: 'unicorn horn', qty: 1 }], items);
    expect(m[1].item).toBeUndefined();
    expect(matchedTotal(m)).toBe(29000);
  });
});

describe('skill proof photos', () => {
  const photo = (k: number, face = true) => ({ id: `p${k}`, uri: `u${k}`, takenInApp: true as const, faceVisible: face, faceMatchScore: face ? 0.9 : 0, takenAt: '', captureHash: `h${k}` });
  it('needs at least 3 photos with the artisan’s face in each', () => {
    expect(checkSkillPhotos([photo(1), photo(2)]).ok).toBe(false);
    expect(checkSkillPhotos([photo(1), photo(2), photo(3, false)]).problems.join(' ')).toMatch(/face/);
    expect(checkSkillPhotos(Array.from({ length: MIN_SKILL_PHOTOS }, (_, i) => photo(i))).ok).toBe(true);
  });
  it('rejects the same photo twice', () => {
    expect(checkSkillPhotos([photo(1), photo(2), { ...photo(3), captureHash: 'h1' }]).ok).toBe(false);
  });
  it('asks two different live questions', () => {
    const q = pickQuestions(42);
    expect(q).toHaveLength(2);
    expect(q[0].id).not.toBe(q[1].id);
  });
});

describe('customers', () => {
  const me = { id: 'c1', identity: { nin: 'not_started', liveness: 'not_started', faceMatch: 'not_started' } } as unknown as Customer;
  const done = (n: number) => Array.from({ length: n }, (_, i) => ({ customerId: 'c1', status: 'completed', escrow: { state: 'released', amount: 1, fundedAt: 'x' } }) as unknown as Job);
  it('offers optional verification only after 3 paid jobs', () => {
    expect(customerVerifyOffer(me, done(2))).toBeNull();
    expect(customerVerifyOffer(me, done(3))).toEqual({ jobs: 3 });
    expect(paidCompletedJobs('c1', [...done(1), { customerId: 'c1', status: 'completed', escrow: { state: 'none', amount: 0 } } as unknown as Job])).toBe(1);
  });
  it('family accounts hold up to 30 members', () => {
    expect(MAX_FAMILY_MEMBERS).toBe(30);
  });
});

describe('packages', () => {
  it('every package can be led by a verified provider in the demo data', () => {
    const arts = seedArtisans();
    for (const p of PACKAGES) expect(arts.some((a) => a.skills.some((s) => s.categoryId === p.items[0].categoryId && s.status === 'approved'))).toBe(true);
  });
});
