import { category } from '../../data/categories';
import { seedArtisans, SERVICE_ITEMS } from '../../data/seed';
import { PACKAGES } from '../../data/showcase';
import { visiblePolicies, policiesFor } from '../../legal/policies';
import { approvedTrades, listedProviders, matchesQuery } from '../directory';

/** Seeded professionals as the app loads them: every onboarding check done, guarantor verified. */
const onboarded = () => seedArtisans().map((a) => (a.identity.faceMatch === 'passed' ? { ...a, activatedAt: a.joinedAt, guarantor: { name: 'G', phone: '+2348100000000', relationship: 'Employer', occupation: 'Chair', status: 'confirmed' as const, check: 'verified' as const } } : a));

describe('All artisans directory', () => {
  const all = onboarded();
  const listed = listedProviders(all);

  it('lists only verified, active providers with an approved skill, best first', () => {
    expect(listed.length).toBeGreaterThan(5);
    for (const a of listed) {
      expect(a.suspended).toBeFalsy();
      expect(approvedTrades(a).length).toBeGreaterThan(0);
    }
    const suspended = { ...all[0], suspended: true };
    expect(listedProviders([suspended])).toHaveLength(0);
  });

  it('search matches names, trades, areas and plain descriptions', () => {
    const bayo = all.find((a) => a.id === 'art_bayo')!;
    expect(matchesQuery(bayo, '')).toBe(true);
    expect(matchesQuery(bayo, 'bayo')).toBe(true);
    expect(matchesQuery(bayo, 'chef')).toBe(true);
    expect(matchesQuery(bayo, 'culinary')).toBe(true);
    expect(matchesQuery(bayo, 'ikoyi')).toBe(true);
    expect(matchesQuery(bayo, 'plumber')).toBe(false);
  });
});

describe('Chef, Culinary Specialist and the event food package', () => {
  it('Chef and Culinary Specialist are trades in Food & Drinks', () => {
    expect(category('chef')).toMatchObject({ name: 'Chef', group: 'Food & Drinks' });
    expect(category('culinary')).toMatchObject({ name: 'Culinary Specialist', group: 'Food & Drinks' });
  });

  it('a verified chef offers both', () => {
    const bayo = listedProviders(onboarded()).find((a) => a.id === 'art_bayo')!;
    expect(approvedTrades(bayo)).toEqual(expect.arrayContaining(['chef', 'culinary']));
  });

  it('the package leads with a chef and every Sleek Services item exists', () => {
    const p = PACKAGES.find((x) => x.id === 'event_food')!;
    expect(p.items[0].categoryId).toBe('chef');
    for (const it of p.items) expect(category(it.categoryId).id).toBe(it.categoryId);
    for (const s of p.services ?? []) expect(SERVICE_ITEMS.some((x) => x.id === s.itemId)).toBe(true);
  });
});

describe('Anyone can sell on Sleek Services', () => {
  it('every account that can open a shop can read the Seller Terms, without agreeing to them at sign-up', () => {
    for (const k of ['customer', 'individual', 'team', 'agency'] as const) {
      expect(visiblePolicies(k)).toContain('seller');
      expect(policiesFor(k)).not.toContain('seller');
    }
    expect(visiblePolicies('seller')).toEqual(policiesFor('seller'));
    expect(visiblePolicies('rider')).toEqual(policiesFor('rider'));
  });
});
