import { NIGERIAN_BANKS } from '../../data/banks';
import { CATEGORIES } from '../../data/categories';
import { directoryArtisans } from '../../data/directory';
import { areasIn, citiesIn, cityInfo, STATES, stateOf } from '../../data/locations';
import { accountKindOf, POLICIES, policiesFor } from '../../legal/policies';
import { artisanSteps, allDone, readyForWork, workBlockers } from '../activation';
import { checkGuarantorSubmission, GUARANTOR_LINK_HOURS, guarantorStage, linkExpired, linkExpiresAt, pickQuestion, guarantorFieldProblems } from '../guarantor';
import { checkDocPhoto, idTypesFor, validateIdNumber } from '../idDocuments';
import type { Artisan, Guarantor } from '../types';
import { checkSkillVideo, MAX_SKILL_VIDEO_SEC, reviewDueAt, reviewHoursLeft } from '../verification';

describe('locations, banks and trades', () => {
  it('covers all 36 states and the FCT, with Lagos and Abuja areas', () => {
    expect(STATES).toHaveLength(37);
    expect(STATES).toContain('FCT');
    expect(areasIn('Lagos').length).toBeGreaterThan(60);
    expect(areasIn('Abuja').length).toBeGreaterThan(30);
    for (const st of STATES) expect(citiesIn(st).length).toBeGreaterThan(0);
    expect(stateOf('Port Harcourt')).toBe('Rivers');
    expect(cityInfo('abuja')?.state).toBe('FCT');
  });
  it('lists every kind of Nigerian bank', () => {
    const names = NIGERIAN_BANKS.map((b) => b.name);
    expect(names.length).toBeGreaterThan(50);
    expect(new Set(names).size).toBe(names.length);
    for (const b of ['Access Bank', 'Guaranty Trust Bank (GTBank)', 'Zenith Bank', 'OPay', 'Moniepoint Microfinance Bank', 'Jaiz Bank']) expect(names).toContain(b);
  });
  it('seeds 2 verified artisans for every trade, in a real city', () => {
    const d = directoryArtisans();
    expect(d).toHaveLength(CATEGORIES.length * 2);
    for (const c of CATEGORIES) expect(d.filter((a) => a.skills[0].categoryId === c.id)).toHaveLength(2);
    for (const a of d) {
      expect(cityInfo(a.city)).toBeDefined();
      expect(readyForWork(a)).toBe(true);
    }
    expect(d.find((a) => a.skills[0].categoryId === 'aso_oke')?.city).toBe('Iseyin');
  });
});

describe('any accepted ID, photographed as a hard copy', () => {
  it('offers NIN, passport, driver’s licence and voter’s card in Nigeria', () => {
    expect(idTypesFor('Nigeria').map((t) => t.id)).toEqual(expect.arrayContaining(['ng_nin', 'ng_passport', 'ng_drivers_licence', 'ng_voters_card']));
  });
  it('validates each document number format', () => {
    expect(validateIdNumber('ng_nin', '12345678901')).toBeNull();
    expect(validateIdNumber('ng_nin', '1234')).not.toBeNull();
    expect(validateIdNumber('ng_passport', 'a12345678')).toBeNull();
    expect(validateIdNumber('ng_passport', '12345678')).not.toBeNull();
    expect(validateIdNumber('ng_drivers_licence', 'ABC12345AA12')).toBeNull();
    expect(validateIdNumber('ng_voters_card', '90F5B0407E295679183')).toBeNull();
  });
  it('refuses photos of screens, photocopies and gallery uploads', () => {
    const good = { capturedInApp: true, screenDetected: false, photocopyDetected: false, cornersVisible: true, readable: true };
    expect(checkDocPhoto(good).ok).toBe(true);
    expect(checkDocPhoto({ ...good, screenDetected: true }).problems.join()).toMatch(/screen/);
    expect(checkDocPhoto({ ...good, photocopyDetected: true }).ok).toBe(false);
    expect(checkDocPhoto({ ...good, capturedInApp: false }).ok).toBe(false);
  });
});

describe('guarantor live link (phase 2)', () => {
  const sentAt = new Date(Date.UTC(2026, 11, 1, 8)).toISOString();
  const g: Guarantor = { name: 'Adebayo Ogunleye', phone: '08031234567', relationship: 'Former employer', occupation: 'Engineer', status: 'confirmed', check: 'link_sent', link: { token: 't1', sentAt, expiresAt: linkExpiresAt(sentAt) }, question: 'What did you eat for breakfast today?' };
  const sub = { statedName: 'Adebayo Ogunleye', statedOccupation: 'Engineer', statedAddress: '12 Allen Avenue, Ikeja, Lagos', question: g.question!, answer: 'Bread and tea', videoSec: 30, livenessPassed: true, faceMatchScore: 0.9, idType: 'ng_nin', idLast4: '1234', idPhotoOk: true };
  it('expires after 48 hours', () => {
    expect(GUARANTOR_LINK_HOURS).toBe(48);
    expect(linkExpired(g, new Date(sentAt).getTime() + 47 * 3_600_000)).toBe(false);
    expect(linkExpired(g, new Date(sentAt).getTime() + 48 * 3_600_000)).toBe(true);
    expect(checkGuarantorSubmission(g, sub, new Date(sentAt).getTime() + 49 * 3_600_000).join()).toMatch(/expired/);
  });
  it('needs the registered full name, an occupation, an answer, a live face that matches the ID and an ID photo', () => {
    const t = new Date(sentAt).getTime() + 3_600_000;
    expect(checkGuarantorSubmission(g, sub, t)).toEqual([]);
    expect(checkGuarantorSubmission(g, { ...sub, statedName: 'Someone Else' }, t).join()).toMatch(/full name/);
    expect(checkGuarantorSubmission(g, { ...sub, answer: 'x' }, t).join()).toMatch(/Answer/);
    // Address is required, and each box gets its own clear message.
    expect(checkGuarantorSubmission(g, { ...sub, statedAddress: '' }, t).join()).toMatch(/home address/);
    expect(checkGuarantorSubmission(g, { ...sub, statedAddress: 'Lagos' }, t).join()).toMatch(/house number, street and area/);
    expect(guarantorFieldProblems({ statedName: 'Nigel', statedOccupation: '', statedAddress: '', answer: 'Allen Avenue' })).toEqual({
      name: 'Enter your full name: first name and surname.',
      occupation: 'Enter your occupation (your work).',
      address: 'Enter your home address.',
    });
    expect(checkGuarantorSubmission(g, { ...sub, faceMatchScore: 0.5 }, t).join()).toMatch(/face/);
    expect(checkGuarantorSubmission(g, { ...sub, idPhotoOk: false }, t).join()).toMatch(/ID/);
  });
  it('asks a random question and reports the stage in plain words', () => {
    expect(pickQuestion('abc', 'Tunde Bakare')).toBe(pickQuestion('abc', 'Tunde Bakare'));
    expect(guarantorStage({ ...g, check: 'submitted' }).label).toMatch(/24 hours/);
    expect(guarantorStage({ ...g, check: 'verified' }).label).toBe('Verified');
  });
});

describe('no work until the Sleek team has verified the guarantor and a skill', () => {
  const base = directoryArtisans()[0];
  it('blocks work while the guarantor or skill is in review; the account opens only once a skill is approved', () => {
    const waiting: Artisan = { ...base, guarantor: { ...base.guarantor!, check: 'submitted' }, skills: [{ ...base.skills[0], status: 'in_review' }] };
    expect(readyForWork(waiting)).toBe(false);
    expect(workBlockers(waiting).join(' ')).toMatch(/Guarantor/);
    expect(workBlockers(waiting).join(' ')).toMatch(/review/);
    expect(allDone(artisanSteps(waiting))).toBe(false);
    // Guarantor still in review is fine to open: it's due after the first transaction.
    expect(allDone(artisanSteps({ ...waiting, skills: [{ ...base.skills[0], status: 'approved' }] }))).toBe(true);
  });
  it('allows skill videos up to 10 minutes, reviewed within 24 hours', () => {
    expect(MAX_SKILL_VIDEO_SEC).toBe(600);
    const v = { id: 'v', uri: 'x', durationSec: 590, recordedInApp: true as const, livenessPassed: true, faceMatchScore: 0.9, recordedAt: 'x', captureHash: 'h' };
    expect(checkSkillVideo(v).ok).toBe(true);
    expect(checkSkillVideo({ ...v, durationSec: 601 }).ok).toBe(false);
    const at = new Date(Date.UTC(2026, 11, 1, 8)).toISOString();
    expect(new Date(reviewDueAt(at)).getTime() - new Date(at).getTime()).toBe(24 * 3_600_000);
    expect(reviewHoursLeft(at, new Date(at).getTime() + 20 * 3_600_000)).toBe(4);
  });
  it('does not need CAC for teams', () => {
    const team: Artisan = { ...base, accountType: 'team', business: { serviceAreas: ['Yaba'], teamSize: 3, completedOnboarding: true } };
    const step = artisanSteps(team).find((x) => x.key === 'business')!;
    expect(step.label).toMatch(/CAC not needed/);
    expect(step.done).toBe(true);
  });
});

describe('policies: every account sees only its own', () => {
  it('gives each account the privacy policy plus its own terms', () => {
    expect(policiesFor('customer')).toEqual(['terms', 'privacy', 'customer']);
    expect(policiesFor('team')).toEqual(['terms', 'privacy', 'team']);
    expect(policiesFor('rider')).toEqual(['terms', 'privacy', 'rider']);
    expect(accountKindOf({ role: 'artisan', accountType: 'agency' })).toBe('agency');
  });
  it('explains refunds, splits and disputes, with unknowns in brackets', () => {
    for (const id of ['customer', 'artisan', 'team', 'agency'] as const) {
      const p = POLICIES.find((x) => x.id === id)!;
      const headings = p.sections.map((s) => s.heading).join(' | ');
      expect(headings).toMatch(/Refunds/);
      expect(headings).toMatch(/Splits/);
      expect(headings).toMatch(/Disputes/);
      expect(headings).toMatch(/Other situations/);
    }
    const customer = JSON.stringify(POLICIES.find((x) => x.id === 'customer'));
    expect(customer).not.toMatch(/20%/);
    expect(JSON.stringify(POLICIES.find((x) => x.id === 'artisan'))).toMatch(/20%/);
    expect(customer).toMatch(/\[/);
  });
});

import { ageOn, ageProblem, clampMinorHours, isMinor, MIN_PRO_AGE, minorExtensionProblem, minorHoursProblem, tradeAllowedFor } from '../age';
import { sellerSteps } from '../activation';
import { category } from '../../data/categories';

describe('age rules: nobody under 16, extra protection for 16–17', () => {
  const now = Date.UTC(2026, 11, 2, 12);
  const born = (yearsAgo: number) => `${2026 - yearsAgo}-06-01`;
  it('works out age from the date of birth', () => {
    expect(ageOn('2010-12-03', now)).toBe(15);
    expect(ageOn('2010-12-02', now)).toBe(16);
  });
  it('lets 16-year-olds book and offer a service, refuses under-16s, and keeps agencies adult', () => {
    expect(MIN_PRO_AGE).toBe(16);
    expect(ageProblem('individual', born(16), now)).toBeNull();
    expect(ageProblem('seller', born(17), now)).toBeNull();
    expect(ageProblem('individual', born(15), now)).toMatch(/16/);
    expect(ageProblem('customer', born(16), now)).toBeNull();
    expect(ageProblem('customer', '2010-12-25', now)).toMatch(/at least 16/);
    expect(ageProblem('agency', born(17), now)).toMatch(/adult/);
    expect(ageProblem('customer', undefined, now)).toMatch(/date of birth/);
  });
  it('keeps under-18s away from high-risk trades and limits hours to 7am–7pm', () => {
    const teen = { dateOfBirth: born(17) };
    expect(isMinor(teen, now)).toBe(true);
    expect(tradeAllowedFor(teen, category('electrician'), now)).toBe(false);
    expect(tradeAllowedFor(teen, category('barber'), now)).toBe(true);
    expect(tradeAllowedFor({ dateOfBirth: born(30) }, category('electrician'), now)).toBe(true);
    expect(minorHoursProblem(new Date(2026, 11, 3, 9), new Date(2026, 11, 3, 12))).toBeNull();
    expect(minorHoursProblem(new Date(2026, 11, 3, 18), new Date(2026, 11, 3, 20))).toMatch(/7am and 7pm/);
  });
  it('does not need CAC for sellers', () => {
    const s = { role: 'seller', email: 'a@b.co', identity: { faceMatch: 'passed' }, guarantor: { status: 'confirmed', check: 'verified' } } as never;
    expect(sellerSteps(s).some((x) => x.key === 'business')).toBe(false);
  });
});

import { demoShop, mediaSrc, shopTheme } from '../../data/shop';

describe('shop pages', () => {
  const a = directoryArtisans()[3];
  it('gives every seeded artisan a colourful shop with photos and a video', () => {
    expect(a.shop?.portfolio.length).toBeGreaterThanOrEqual(4);
    expect(a.shop?.portfolio.some((p) => p.kind === 'video')).toBe(true);
    expect(a.shop?.tagline).toBeTruthy();
    expect(shopTheme(a).key).toBe(a.shop!.theme);
    expect(demoShop(a)).toEqual(demoShop(a));
  });
  it('draws demo work photos as labelled sample pictures', () => {
    const photo = a.shop!.portfolio.find((p) => p.kind === 'photo')!;
    const src = mediaSrc(photo, shopTheme(a).key)!;
    expect(src.startsWith('data:image/svg+xml;base64,')).toBe(true);
    expect(decodeURIComponent(escape(atob(src.split(',')[1])))).toContain('Sample photo');
  });
});

import { offerNote, priceRange } from '../priceGuide';
import { seedArtisans } from '../../data/seed';
import { responsiveness } from '../ranking';
import { en } from '../../i18n/en';
import { yo } from '../../i18n/yo';
import { ha } from '../../i18n/ha';
import { ig } from '../../i18n/ig';
import { supportCopy } from '../../i18n/support';
import { RULES } from '../../data/rules';

describe('typical prices by trade and area', () => {
  const all = [...seedArtisans(), ...directoryArtisans()];
  it('falls back from area to city to state to Nigeria, then to a rough guide', () => {
    const r = priceRange(all, [], category('plumber'), { city: 'Lagos', area: 'Yaba' });
    expect(['area', 'city', 'state', 'nigeria']).toContain(r.scope);
    expect(r.low).toBeLessThanOrEqual(r.typical);
    expect(r.typical).toBeLessThanOrEqual(r.high);
    expect(r.sample).toBeGreaterThanOrEqual(3);
    const rough = priceRange([], [], category('plumber'), { city: 'Lagos' });
    expect(rough.scope).toBe('rough');
  });
  it('uses the closest place with enough prices', () => {
    const mk = (id: string, city: string, area: string, p: number) => ({ ...all[0], id, city, area, startingPrices: { plumber: p } });
    const local = [mk('a', 'Lagos', 'Yaba', 10000), mk('b', 'Lagos', 'Yaba', 12000), mk('c', 'Lagos', 'Yaba', 14000), mk('d', 'Kano', 'Fagge', 90000)];
    const r = priceRange(local, [], category('plumber'), { city: 'Lagos', area: 'Yaba' });
    expect(r.scope).toBe('area');
    expect(r.high).toBeLessThan(20000);
  });
  it('flags offers well outside the range without blocking them', () => {
    const r = { low: 10000, typical: 15000, high: 20000, sample: 5, scope: 'city' as const, place: 'Lagos' };
    expect(offerNote(r, 15000)).toBeNull();
    expect(offerNote(r, 40000)?.tone).toBe('warning');
    expect(offerNote(r, 22000)?.tone).toBe('info');
  });
});

describe('ranking, rules and languages', () => {
  it('rewards quick replies', () => {
    expect(responsiveness(10)).toBeGreaterThan(responsiveness(600));
    expect(responsiveness(undefined)).toBeGreaterThan(responsiveness(5000));
  });
  it('explains every strict rule for both customers and professionals', () => {
    for (const r of Object.values(RULES)) {
      expect(r.why.length).toBeGreaterThan(20);
      expect(r.forCustomers.length).toBeGreaterThan(10);
      expect(r.forPros.length).toBeGreaterThan(10);
    }
  });
  it('translates every key into Yoruba, Hausa and Igbo', () => {
    for (const dict of [yo, ha, ig]) for (const k of Object.keys(en)) expect(dict[k as keyof typeof en]).toBeTruthy();
  });
  it('answers support in the chosen language', () => {
    expect(supportCopy('pcm', 'Tobi', 'Refund', false).firstReply).toMatch(/How far/);
    expect(supportCopy('ha', 'Musa', 'Refund', false).firstReply).toMatch(/Sannu/);
  });
});

import { PROTECTION_DAYS } from '../protection';
import { POLICIES as ALL_POLICIES } from '../../legal/policies';

describe('protection wording', () => {
  it('gives 14 days of Sleek Protection', () => {
    expect(PROTECTION_DAYS).toBe(14);
    expect(JSON.stringify(ALL_POLICIES.find((p) => p.id === 'customer'))).toContain('14 days to claim');
  });
  it('never says Sleek itself holds customers’ money', () => {
    const all = JSON.stringify(ALL_POLICIES) + JSON.stringify(RULES) + JSON.stringify(en);
    expect(all).not.toMatch(/Sleek holds|held by Sleek|held safely by Sleek|money is held/i);
  });
});

describe('appeals', () => {
  it('gives 14 days to appeal everywhere', () => {
    const all = JSON.stringify(ALL_POLICIES);
    expect(all).not.toMatch(/appeal[^.]{0,60}within 7 days|Appeals: reply through Support within 7 days/i);
    expect(all).toContain('appeal once within 14 days');
    expect(all).toContain('Appeals: reply through Support within 14 days');
  });
});

describe('terms and conditions', () => {
  it('apply to everyone and cover the essentials', () => {
    const t = ALL_POLICIES.find((p) => p.id === 'terms')!;
    expect(t.sections.length).toBeGreaterThanOrEqual(25);
    const txt = JSON.stringify(t);
    for (const w of ['at least 16', 'marketplace', 'Sleek Protect Pay', '14 days', 'Nigeria', 'English version applies']) expect(txt).toContain(w);
    expect(txt).not.toMatch(/20%|Sleek holds|held by Sleek/);
  });
});

describe('under-18 hours: more time and working hours', () => {
  const at = (h: number, m = 0) => new Date(2026, 5, 10, h, m);
  it('more time must end by 7pm on the same day', () => {
    expect(minorExtensionProblem(at(18), at(19))).toBeNull();
    expect(minorExtensionProblem(at(18), at(19, 30))).toMatch(/7pm/);
    expect(minorExtensionProblem(at(18), new Date(2026, 5, 11, 8))).toMatch(/7pm/);
  });
  it('working hours are kept inside 7am–7pm and never empty', () => {
    expect(clampMinorHours({ start: 5, end: 22 })).toEqual({ start: 7, end: 19 });
    expect(clampMinorHours({ start: 9, end: 17 })).toEqual({ start: 9, end: 17 });
    expect(clampMinorHours({ start: 20, end: 23 })).toEqual({ start: 18, end: 19 });
  });
});
