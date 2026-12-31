import { emptyPool } from '../domain/pricePool';
import { demoWorkPhoto } from './shop';
import { windowForDays } from '../domain/longJob';
import { splitParts } from '../domain/payPlan';
import type {
  Courier,
  Rider,
  Seller,
  Admin,
  Artisan,
  ArtisanAccountType,
  ChatMessage,
  Customer,
  CustomerReview,
  Dispute,
  IdentityVerification,
  Job,
  Review,
  ServiceItem,
  SkillVerification,
  TrustStats,
  Worker,
} from '../domain/types';

/**
 * Demo dataset. In production this comes from the Sleek API; the shapes are
 * identical so swapping the data source does not touch the UI.
 */

const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString();

const verifiedId = (name: string, score = 0.94): IdentityVerification => ({
  nin: 'passed',
  ninLast4: String(1000 + Math.floor(score * 8999)).slice(-4),
  liveness: 'passed',
  faceMatch: 'passed',
  faceMatchScore: score,
  verifiedAt: iso(Date.now() - 120 * DAY),
  fullNameOnRecord: name,
});

const skill = (categoryId: string, status: SkillVerification['status'] = 'approved', qualityScore = 4.4): SkillVerification => ({
  categoryId,
  status,
  qualityScore: status === 'approved' ? qualityScore : undefined,
  submittedAt: iso(Date.now() - 100 * DAY),
  decidedAt: status === 'approved' ? iso(Date.now() - 98 * DAY) : undefined,
});

const stats = (completed: number, avg: number, extra: Partial<TrustStats> = {}): TrustStats => ({
  completedJobs: completed,
  cancelledByArtisan: 0,
  disputesOpened: 0,
  disputesLost: 0,
  ruleViolations: 0,
  ratingSum: Math.round(avg * Math.max(1, Math.round(completed * 0.8)) * 10) / 10,
  ratingCount: Math.max(completed ? 1 : 0, Math.round(completed * 0.8)),
  onTimeRate: 0.95,
  ...extra,
});

const weekHours = (start = 8, end = 18, sunday = false): Artisan['workingHours'] => ({
  0: sunday ? { start: 12, end: 18 } : null,
  1: { start, end },
  2: { start, end },
  3: { start, end },
  4: { start, end },
  5: { start, end },
  6: { start: Math.max(start, 9), end: Math.min(end, 16) },
});

const COLORS = ['#0EA5E9', '#0B3D91', '#0284C7', '#1E40AF', '#0369A1', '#2563EB', '#0F766E', '#7C3AED', '#B45309', '#BE185D'];

let phoneSeq = 10;
const GENDERS: Record<string, 'male' | 'female'> = {'art_tunde': 'male', 'art_chioma': 'female', 'art_emeka': 'male', 'art_bisi': 'female', 'art_musa': 'male', 'art_grace': 'female', 'art_kelechi': 'male', 'art_aisha': 'female', 'art_femi': 'male', 'art_ngozi': 'female', 'art_sola': 'male', 'art_ibrahim': 'male', 'art_yemi': 'male', 'art_offline': 'male', 'art_brightclean': 'female', 'art_buildpro': 'male', 'art_bayo': 'male'};
function artisan(
  id: string,
  name: string,
  area: string,
  city: string,
  skills: SkillVerification[],
  prices: Record<string, number>,
  s: TrustStats,
  opts: {
    accountType?: ArtisanAccountType;
    businessName?: string;
    bio?: string;
    years?: number;
    online?: boolean;
    workers?: Worker[];
    hours?: Artisan['workingHours'];
    faceScore?: number;
  } = {},
): Artisan {
  return {
    gender: GENDERS[id],
    id,
    role: 'artisan',
    accountType: opts.accountType ?? 'individual',
    businessName: opts.businessName,
    name,
    phone: id === DEMO_ARTISAN_ID ? '+2348000000000' : `+23480${String(phoneSeq++).padStart(8, '0')}`,
    bio: opts.bio ?? `Experienced professional serving ${area} and nearby areas. Neat work, on time, and I explain everything before I start.`,
    area,
    city,
    yearsExperience: opts.years ?? 5,
    online: opts.online ?? true,
    identity: verifiedId(name, opts.faceScore),
    skills,
    startingPrices: prices,
    stats: s,
    workers: opts.workers ?? [],
    calendarMode: opts.accountType && opts.accountType !== 'individual' ? 'shared' : undefined,
    // Seeded teams and agencies already finished their business details.
    business: opts.accountType && opts.accountType !== 'individual' ? { serviceAreas: [area], teamSize: (opts.workers ?? []).length || 1, cacNumber: opts.accountType === 'agency' ? `RC ${1_200_000 + id.length * 7919}` : undefined, completedOnboarding: true } : undefined,
    workingHours: opts.hours ?? weekHours(),
    joinedAt: iso(Date.now() - 300 * DAY),
    avatarColor: COLORS[id.length % COLORS.length],
    payoutAccount: { bankName: 'GTBank', accountNumberLast4: '4417', accountName: name, verified: true },
  };
}


const worker = (id: string, name: string, skills: SkillVerification[], color: string): Worker => ({
  id,
  name,
  identity: verifiedId(name, 0.92),
  skills,
  active: true,
  avatarColor: color,
});

export const DEMO_ARTISAN_ID = 'art_tunde';
export const DEMO_TEAM_ID = 'art_brightclean';
export const DEMO_CUSTOMER_ID = 'cus_amaka';
export const DEMO_ADMIN_ID = 'adm_sleek';

export function seedArtisans(): Artisan[] {
  return [
    artisan(DEMO_ARTISAN_ID, 'Tunde Bakare', 'Yaba', 'Lagos', [skill('mechanic', 'approved', 4.7), skill('auto_electrician', 'approved', 4.3), skill('electrician', 'in_review')], { mechanic: 15000, auto_electrician: 18000 }, stats(142, 4.8), {
      bio: 'Toyota & Honda specialist. 11 years in the workshop, now mobile. I come with my own tools and diagnostic scanner.',
      years: 11,
    }),
    artisan('art_chioma', 'Chioma Okafor', 'Lekki Phase 1', 'Lagos', [skill('tailor', 'approved', 4.9), skill('gele', 'approved', 4.6)], { tailor: 25000, gele: 8000 }, stats(210, 4.9), {
      bio: 'Bespoke native and corporate wear. Home measurement visits, fittings, and quick alterations.',
      years: 9,
      hours: weekHours(9, 19, true),
    }),
    artisan('art_emeka', 'Emeka Nwosu', 'Gwarinpa', 'Abuja', [skill('electrician', 'approved', 4.6), skill('solar_installer', 'approved', 4.5)], { electrician: 12000, solar_installer: 85000 }, stats(96, 4.7), {
      bio: 'COREN-registered electrician. House wiring, faults, changeover switches and full solar/inverter installs.',
      years: 8,
    }),
    artisan('art_bisi', 'Bisi Adeyemi', 'Ikeja GRA', 'Lagos', [skill('photographer', 'approved', 4.8), skill('videographer', 'approved', 4.4)], { photographer: 45000, videographer: 80000 }, stats(78, 4.8), {
      bio: 'Portraits, birthdays, owambe and corporate events. Edited photos delivered in 72 hours.',
      years: 6,
      hours: weekHours(7, 22, true),
    }),
    artisan('art_musa', 'Musa Ibrahim', 'Surulere', 'Lagos', [skill('plumber', 'approved', 4.2)], { plumber: 10000 }, stats(54, 4.5, { cancelledByArtisan: 2, onTimeRate: 0.88 }), { years: 7 }),
    artisan('art_grace', 'Grace Effiong', 'GRA Phase 2', 'Port Harcourt', [skill('cleaner', 'approved', 4.6), skill('laundry', 'approved', 4.5)], { cleaner: 15000, laundry: 6000 }, stats(65, 4.7), { years: 4 }),
    artisan('art_kelechi', 'Kelechi Eze', 'Yaba', 'Lagos', [skill('carpenter', 'approved', 4.5), skill('furniture_repair', 'approved', 4.4)], { carpenter: 20000, furniture_repair: 12000 }, stats(88, 4.6), { years: 12 }),
    artisan('art_aisha', 'Aisha Bello', 'Wuse 2', 'Abuja', [skill('makeup', 'approved', 4.8), skill('hair_stylist', 'approved', 4.7)], { makeup: 30000, hair_stylist: 15000 }, stats(132, 4.9), { years: 6, hours: weekHours(6, 20, true) }),
    artisan('art_femi', 'Femi Ogunleye', 'Ajah', 'Lagos', [skill('ac_tech', 'approved', 4.4), skill('fridge_tech', 'approved', 4.2)], { ac_tech: 15000, fridge_tech: 12000 }, stats(41, 4.4), { years: 5 }),
    artisan('art_ngozi', 'Ngozi Umeh', 'Independence Layout', 'Enugu', [skill('tutor', 'approved', 4.7)], { tutor: 20000 }, stats(29, 4.8), { years: 10 }),
    artisan('art_sola', 'Sola Akinwale', 'Magodo', 'Lagos', [skill('mechanic', 'approved', 4.1), skill('vulcanizer', 'approved', 4.0)], { mechanic: 12000, vulcanizer: 3000 }, stats(23, 4.2, { ruleViolations: 1, lastViolationAt: iso(Date.now() - 10 * DAY) }), { years: 3 }),
    artisan('art_ibrahim', 'Ibrahim Sani', 'Nassarawa', 'Kano', [skill('generator_tech', 'approved', 4.5), skill('welder', 'approved', 4.3)], { generator_tech: 8000, welder: 25000 }, stats(70, 4.6), { years: 9 }),
    artisan('art_yemi', 'Yemi Daniels', 'Lekki Phase 1', 'Lagos', [skill('dj', 'approved', 4.6), skill('mc', 'approved', 4.5), skill('sound_engineer', 'approved', 4.4)], { dj: 120000, mc: 100000, sound_engineer: 80000 }, stats(45, 4.7), { years: 7, hours: weekHours(10, 23, true) }),
    artisan('art_bayo', 'Bayo Adekunle', 'Ikoyi', 'Lagos', [skill('chef', 'approved', 4.8), skill('culinary', 'approved', 4.7), skill('party_jollof', 'approved', 4.8)], { chef: 60000, culinary: 120000, party_jollof: 90000 }, stats(118, 4.8), {
      bio: 'Trained chef. Private dinners, owambe jollof and full event menus, plated and served hot. I bring my own knives and pans.',
      years: 10,
      hours: weekHours(8, 22, true),
    }),
    artisan('art_offline', 'Peter Obi-Okon', 'Ikoyi', 'Lagos', [skill('painter', 'approved', 4.3)], { painter: 50000 }, stats(30, 4.3)),
    artisan(DEMO_TEAM_ID, 'Funmi Alade', 'Ikeja', 'Lagos', [skill('cleaner', 'approved', 4.7), skill('deep_cleaning', 'approved', 4.6), skill('fumigation', 'approved', 4.4)], { cleaner: 18000, deep_cleaning: 60000, fumigation: 35000 }, stats(320, 4.8), {
      accountType: 'team',
      businessName: 'BrightClean Team',
      bio: 'A verified team of 4 cleaners. Homes, offices and post-construction deep cleans. We bring all equipment.',
      years: 6,
      workers: [
        worker('wk_bc_1', 'Funmi Alade', [skill('cleaner'), skill('deep_cleaning')], '#0EA5E9'),
        worker('wk_bc_2', 'Joy Nnamdi', [skill('cleaner'), skill('fumigation')], '#0B3D91'),
        worker('wk_bc_3', 'Tobi Lawal', [skill('cleaner'), skill('deep_cleaning')], '#0284C7'),
        worker('wk_bc_4', 'Hauwa Musa', [skill('cleaner', 'in_review')], '#7C3AED'),
      ],
    }),
    artisan('art_buildpro', 'Olumide Coker', 'Victoria Island', 'Lagos', [skill('electrician', 'approved', 4.6), skill('plumber', 'approved', 4.5), skill('painter', 'approved', 4.5), skill('tiler', 'approved', 4.6), skill('pop_ceiling', 'approved', 4.4)], { electrician: 15000, plumber: 12000, painter: 60000, tiler: 80000, pop_ceiling: 120000 }, stats(512, 4.7), {
      accountType: 'agency',
      businessName: 'BuildPro Services',
      bio: 'Facility & renovation agency with verified electricians, plumbers, painters and tilers. Same-day dispatch across Lagos.',
      years: 14,
      workers: [
        worker('wk_bp_1', 'Chinedu Obi', [skill('electrician'), skill('solar_installer')], '#0B3D91'),
        worker('wk_bp_2', 'Yusuf Adamu', [skill('plumber')], '#0EA5E9'),
        worker('wk_bp_3', 'Segun Martins', [skill('painter'), skill('pop_ceiling')], '#B45309'),
        worker('wk_bp_4', 'Kunle Ade', [skill('tiler'), skill('mason')], '#0F766E'),
        worker('wk_bp_5', 'Ebuka Mba', [skill('electrician')], '#1E40AF'),
      ],
    }),
    artisan('art_swiftmove', 'Dayo Bankole', 'Ikeja', 'Lagos', [skill('movers', 'approved', 4.7), skill('handyman', 'approved', 4.5), skill('tv_mounting', 'approved', 4.6)], { movers: 85000, handyman: 10000, tv_mounting: 12000 }, stats(268, 4.8), {
      accountType: 'team',
      businessName: 'SwiftMove Crew',
      bio: 'A verified crew of 5 with our own van. Packing, moving, and setting up your new place the same day.',
      years: 7,
      workers: [
        worker('wk_sm_1', 'Dayo Bankole', [skill('movers'), skill('handyman')], '#B45309'),
        worker('wk_sm_2', 'Uche Obi', [skill('movers')], '#0B3D91'),
        worker('wk_sm_3', 'Sani Bala', [skill('movers'), skill('tv_mounting')], '#0EA5E9'),
      ],
    }),
    artisan('art_glamsquad', 'Tolu Ajayi', 'Lekki Phase 1', 'Lagos', [skill('makeup', 'approved', 4.9), skill('gele', 'approved', 4.8), skill('hair_stylist', 'approved', 4.7), skill('nails', 'approved', 4.6)], { makeup: 35000, gele: 10000, hair_stylist: 20000, nails: 12000 }, stats(305, 4.9), {
      accountType: 'team',
      businessName: 'Glam Squad NG',
      bio: 'Bridal and owambe glam: makeup, gele, hair and nails. We come to you, early-morning calls welcome.',
      years: 5,
      hours: weekHours(5, 21, true),
      workers: [
        worker('wk_gs_1', 'Tolu Ajayi', [skill('makeup')], '#D23B6E'),
        worker('wk_gs_2', 'Ada Kalu', [skill('gele'), skill('hair_stylist')], '#6D4AE6'),
        worker('wk_gs_3', 'Zainab Yusuf', [skill('nails')], '#0EA5E9'),
      ],
    }),
    artisan('art_autofix', 'Ikenna Obi', 'Surulere', 'Lagos', [skill('mechanic', 'approved', 4.6), skill('auto_ac', 'approved', 4.5), skill('car_detailing', 'approved', 4.7), skill('auto_electrician', 'approved', 4.4)], { mechanic: 18000, auto_ac: 15000, car_detailing: 20000, auto_electrician: 18000 }, stats(190, 4.7), {
      accountType: 'team',
      businessName: 'AutoFix Mobile',
      bio: 'Mobile car care team: servicing, AC, diagnostics and detailing at your home or office.',
      years: 8,
      workers: [
        worker('wk_af_1', 'Ikenna Obi', [skill('mechanic')], '#0B3D91'),
        worker('wk_af_2', 'Wale Ojo', [skill('auto_ac'), skill('auto_electrician')], '#0F766E'),
        worker('wk_af_3', 'Emmanuel Udo', [skill('car_detailing')], '#0EA5E9'),
      ],
    }),
    artisan('art_homecare', 'Bola Adewale', 'Ikeja GRA', 'Lagos', [skill('generator_tech', 'approved', 4.7), skill('electrician', 'approved', 4.6), skill('plumber', 'approved', 4.5), skill('ac_tech', 'approved', 4.6), skill('solar_installer', 'approved', 4.5), skill('deep_cleaning', 'approved', 4.6), skill('fumigation', 'approved', 4.5), skill('handyman', 'approved', 4.6)], { generator_tech: 12000, electrician: 14000, plumber: 12000, ac_tech: 16000, solar_installer: 90000, deep_cleaning: 65000, fumigation: 38000, handyman: 10000 }, stats(640, 4.8), {
      accountType: 'agency',
      businessName: 'HomeCare Pro',
      bio: 'Home maintenance agency: generators, power, plumbing, AC and cleaning. One call, the right verified pro.',
      years: 11,
      workers: [
        worker('wk_hc_1', 'Bola Adewale', [skill('generator_tech'), skill('electrician')], '#E0532F'),
        worker('wk_hc_2', 'Garba Musa', [skill('ac_tech')], '#0EA5E9'),
        worker('wk_hc_3', 'Nkechi Ani', [skill('deep_cleaning'), skill('fumigation')], '#0F9C8A'),
        worker('wk_hc_4', 'Tayo Ade', [skill('plumber'), skill('handyman')], '#0B3D91'),
      ],
    }),
    artisan('art_eventhub', 'Kemi Lawson', 'Victoria Island', 'Lagos', [skill('event_planner', 'approved', 4.8), skill('stage_lighting', 'approved', 4.6), skill('dj', 'approved', 4.7), skill('caterer', 'approved', 4.8), skill('chef', 'approved', 4.7), skill('culinary', 'approved', 4.6), skill('decorator', 'approved', 4.7), skill('mc', 'approved', 4.6), skill('ushers', 'approved', 4.5)], { event_planner: 250000, stage_lighting: 180000, dj: 110000, caterer: 150000, chef: 80000, culinary: 140000, decorator: 120000, mc: 90000, ushers: 40000 }, stats(220, 4.8), {
      accountType: 'agency',
      businessName: 'EventHub',
      bio: 'Owambe to corporate: DJ, MC, catering, décor and ushers from one verified agency.',
      years: 9,
      hours: weekHours(8, 23, true),
      workers: [
        worker('wk_eh_1', 'Kemi Lawson', [skill('decorator')], '#D23B6E'),
        worker('wk_eh_2', 'DJ Spinz', [skill('dj')], '#6D4AE6'),
        worker('wk_eh_3', 'Mama Tee', [skill('caterer')], '#B7791F'),
      ],
    }),
  ];
}

export function seedCustomers(): Customer[] {
  return [
    {
      id: DEMO_CUSTOMER_ID,
      role: 'customer',
      name: 'Amaka Johnson',
      phone: '+2348000000001',
      area: 'Yaba',
      city: 'Lagos',
      joinedAt: iso(Date.now() - 60 * DAY),
      favourites: ['art_tunde', 'art_chioma'],
      customerStats: { ratingCount: 4, professionalismSum: 19, claritySum: 18, paymentSum: 20 },
      credit: 0,
      addresses: [
        { label: 'Home', line1: '14 Alagomeji Street', area: 'Yaba', city: 'Lagos', state: 'Lagos', landmark: 'Opposite the pharmacy' },
        { label: 'Office', line1: '3 Herbert Macaulay Way', area: 'Yaba', city: 'Lagos', state: 'Lagos' },
      ],
      email: 'amaka.johnson@example.com',
      identity: { nin: 'passed', ninLast4: '4821', liveness: 'passed', faceMatch: 'not_started', verifiedAt: iso(Date.now() - 59 * DAY), ninHash: 'demo-amaka' },
      authProvider: 'google',
    },
    {
      id: 'cus_tobi',
      role: 'customer',
      name: 'Tobi Adeleke',
      phone: '+2348000000301',
      area: 'Surulere',
      city: 'Lagos',
      joinedAt: iso(Date.now() - 41 * DAY),
      credit: 0,
      addresses: [{ label: 'Home', line1: '22 Adeniran Ogunsanya Street', area: 'Surulere', city: 'Lagos', state: 'Lagos' }],
      email: 'tobi.adeleke@example.com',
      identity: { nin: 'passed', ninLast4: '7730', liveness: 'passed', faceMatch: 'not_started', verifiedAt: iso(Date.now() - 40 * DAY), ninHash: 'demo-tobi' },
    },
    {
      id: 'cus_ngozi',
      role: 'customer',
      name: 'Ngozi Okeke',
      phone: '+2348000000302',
      area: 'Lekki',
      city: 'Lagos',
      joinedAt: iso(Date.now() - 18 * DAY),
      credit: 0,
      // Did the live face check (customers verify with their face, no ID card).
      identity: { nin: 'not_started', liveness: 'passed', faceMatch: 'not_started', verifiedAt: iso(Date.now() - 17 * DAY) },
      addresses: [{ label: 'Home', line1: '5 Admiralty Way', area: 'Lekki', city: 'Lagos', state: 'Lagos', landmark: 'Lekki Phase 1' }],
    },
  ];
}

export const SEED_ADMIN: Admin = { id: DEMO_ADMIN_ID, role: 'admin', name: 'Sleek Trust Team', phone: '+2348000000009' };

const REVIEW_TEXT = [
  'Came on time and explained the problem clearly. Fixed it properly.',
  'Very neat work. I will book again.',
  'Professional and polite. Sleek Protect Pay made me feel safe.',
  'Good job, a little late but kept me informed in the chat.',
  'Excellent! Exactly what I asked for.',
  'Fair price and quality work.',
];
const NAMES = ['Ada O.', 'Kunle A.', 'Zainab M.', 'Ifeoma C.', 'Bola T.', 'Uche N.', 'Halima S.', 'Dayo F.'];

export function seedReviews(artisans: Artisan[]): Review[] {
  const out: Review[] = [];
  artisans.forEach((a, ai) => {
    const approved = a.skills.filter((s) => s.status === 'approved');
    for (let i = 0; i < Math.min(4, a.stats.ratingCount); i++) {
      out.push({
        id: `rev_${a.id}_${i}`,
        jobId: `job_hist_${a.id}_${i}`,
        artisanId: a.id,
        customerName: NAMES[(ai + i) % NAMES.length],
        rating: i === 3 ? 4 : 5,
        comment: REVIEW_TEXT[(ai + i) % REVIEW_TEXT.length],
        categoryId: approved[i % Math.max(1, approved.length)]?.categoryId ?? 'cleaner',
        at: iso(Date.now() - (i + 1) * 9 * DAY),
      });
    }
  });
  return out;
}

/** A couple of in-flight jobs so every screen has something real to show. */
export function seedJobs(customer: Customer): { jobs: Job[]; messages: ChatMessage[] } {
  const now = Date.now();
  const start = new Date(now + 2 * DAY);
  start.setHours(10, 0, 0, 0);
  const end = new Date(start.getTime() + 2 * 3_600_000);
  const ac: Job = {
    id: 'job_demo_ac',
    customerId: customer.id,
    artisanId: 'art_femi',
    categoryId: 'ac_tech',
    title: 'AC not cooling',
    description: 'Split unit in the bedroom blows warm air. Probably needs gas or servicing.',
    window: { start: start.toISOString(), end: end.toISOString() },
    address: customer.addresses[0],
    size: 'short',
    status: 'requested',
    pricePool: {
      offers: [{ id: 'off_demo_1', by: 'artisan', amount: 18000, at: iso(now - 3_600_000), status: 'pending', note: 'Includes servicing + gas top-up check' }],
    },
    escrow: { state: 'none', amount: 0 },
    issuePhotos: [],
    createdAt: iso(now - 4 * 3_600_000),
    updatedAt: iso(now - 3_600_000),
    timeline: [{ at: iso(now - 4 * 3_600_000), label: 'Request sent to Femi Ogunleye', by: 'customer' }],
    origin: 'app',
  };
  const messages: ChatMessage[] = [
    { id: 'msg_d1', jobId: ac.id, from: 'system', kind: 'system', text: 'Chat is protected by Sleek. Phone numbers, emails and off-app contact are blocked. Your address is shared only after you pay into Sleek Protect Pay.', at: iso(now - 4 * 3_600_000) },
    { id: 'msg_d2', jobId: ac.id, from: 'customer', kind: 'text', text: 'Good afternoon. My bedroom AC is blowing warm air. Can you come on the date I picked?', at: iso(now - 4 * 3_600_000 + 60_000) },
    { id: 'msg_d3', jobId: ac.id, from: 'artisan', kind: 'text', text: 'Good afternoon ma. Yes I can. It is likely low gas or a dirty coil. I will service it and check the gas.', at: iso(now - 3_700_000) },
    { id: 'msg_d4', jobId: ac.id, from: 'artisan', kind: 'price', text: 'Proposed ₦18,000', at: iso(now - 3_600_000), offerId: 'off_demo_1' },
  ];
  // History so Job History, Insights, Favourites and Rebook have real data.
  const past = (id: string, artisanId: string, categoryId: string, title: string, daysAgo: number, amount: number, over: Partial<Job>): Job => {
    const st = new Date(now - daysAgo * DAY);
    st.setHours(11, 0, 0, 0);
    const en = new Date(st.getTime() + 2 * 3_600_000);
    return {
      id,
      customerId: customer.id,
      artisanId,
      categoryId,
      title,
      description: title,
      window: { start: st.toISOString(), end: en.toISOString() },
      address: customer.addresses[0],
      size: 'short',
      status: 'completed',
      pricePool: { offers: [{ id: `${id}_o`, by: 'artisan', amount, at: iso(st.getTime() - DAY), status: 'accepted' }], locked: { amount, lockedAt: iso(st.getTime() - DAY), offerId: `${id}_o` } },
      escrow: { state: 'released', amount, fundedAt: iso(st.getTime() - DAY), paymentRef: `ESC_${id}`, releasedAt: iso(en.getTime() + 3_600_000), releasedToArtisan: Math.round(amount * 0.8), commission: Math.round(amount * 0.2), refundedToCustomer: 0, releaseReason: 'customer_approved' },
      issuePhotos: [],
      createdAt: iso(st.getTime() - 2 * DAY),
      updatedAt: iso(en.getTime()),
      timeline: [{ at: iso(st.getTime() - 2 * DAY), label: 'Request sent', by: 'customer' }],
      origin: 'app',
      enRouteAt: iso(st.getTime() - 1_800_000),
      startedAt: iso(st.getTime()),
      // Demo proof photos (labelled samples) so artisans can try adding them to their shop page.
      proof: { photos: [0, 1, 2].map((n) => ({ id: `${id}_ph${n}`, uri: demoWorkPhoto(categoryId, n, 'sky', title), purpose: 'proof_of_work' as const, capturedAt: iso(en.getTime()), loggedBy: artisanId, jobId: id })), note: 'Done and tested.', submittedAt: iso(en.getTime()), autoReleaseAt: iso(en.getTime() + DAY) },
      ...over,
    };
  };
  const history: Job[] = [
    past('job_hist_brakes', 'art_tunde', 'mechanic', 'Brake pad replacement', 18, 18000, { reviewId: 'rev_art_tunde_0', customerReviewId: 'crev_hist_brakes' }),
    past('job_hist_agbada', 'art_chioma', 'tailor', 'Agbada for a wedding', 40, 45000, { reviewId: 'rev_art_chioma_0', tip: { amount: 2000, at: iso(now - 39 * DAY), reference: 'TIP_hist' } }),
    past('job_hist_tap', 'art_musa', 'plumber', 'Leaking kitchen tap', 9, 8000, {
      status: 'cancelled',
      escrow: { state: 'refunded', amount: 8000, fundedAt: iso(now - 11 * DAY), refundedToCustomer: 8000, releasedToArtisan: 0, commission: 0, releasedAt: iso(now - 10 * DAY) },
      cancellation: { by: 'customer', reason: 'Fixed it myself', at: iso(now - 10 * DAY), refundAmount: 8000, artisanCompensation: 0 },
      enRouteAt: undefined,
      startedAt: undefined,
      proof: undefined,
    }),
    past('job_hist_wardrobe', 'art_kelechi', 'carpenter', 'Wardrobe door rehang', 55, 24000, {
      status: 'resolved',
      disputeId: 'dsp_hist_wardrobe',
      escrow: { state: 'partially_refunded', amount: 24000, fundedAt: iso(now - 56 * DAY), releasedAt: iso(now - 52 * DAY), releasedToArtisan: 9600, commission: 2400, refundedToCustomer: 12000, releaseReason: 'dispute_resolution' },
    }),
  ];
  const up = new Date(now + DAY);
  up.setHours(10, 0, 0, 0);
  const upcoming: Job = {
    ...past('job_demo_upcoming', 'art_tunde', 'mechanic', 'Car service + oil change', 0, 25000, {}),
    window: { start: up.toISOString(), end: new Date(up.getTime() + 2 * 3_600_000).toISOString() },
    status: 'funded',
    escrow: { state: 'held', amount: 25000, fundedAt: iso(now - 3_600_000), paymentRef: 'ESC_demo_upcoming' },
    enRouteAt: undefined,
    startedAt: undefined,
    proof: undefined,
  };
  messages.push({ id: 'msg_up1', jobId: upcoming.id, from: 'system', kind: 'system', text: 'Paid into Sleek Protect Pay: ₦25,000 is protected. The job address is now shared with the artisan.', at: iso(now - 3_600_000) });
  messages.push({ id: 'msg_up2', jobId: upcoming.id, from: 'artisan', kind: 'materials', text: 'Materials needed (2)', at: iso(now - 3_000_000), materials: [{ name: 'Engine oil 5W-30 4 litres', qty: 1 }, { name: 'Oil filter Corolla', qty: 1 }] });
  const soon = new Date(now + 40 * 60_000);
  const enroute: Job = {
    ...past('job_demo_enroute', 'art_musa', 'plumber', 'Bathroom tap and shower fix', 0, 14000, {}),
    window: { start: soon.toISOString(), end: new Date(soon.getTime() + 2 * 3_600_000).toISOString() },
    status: 'funded',
    escrow: { state: 'held', amount: 14000, fundedAt: iso(now - 2 * 3_600_000), paymentRef: 'ESC_demo_enroute' },
    enRouteAt: iso(now - 3 * 60_000),
    startedAt: undefined,
    proof: undefined,
  };
  messages.push({ id: 'msg_er1', jobId: enroute.id, from: 'system', kind: 'system', text: 'Paid into Sleek Protect Pay: ₦14,000 is protected. The job address is now shared with the artisan.', at: iso(now - 2 * 3_600_000) });
  messages.push({ id: 'msg_er2', jobId: enroute.id, from: 'system', kind: 'system', text: 'Musa is on the way. Open the live map to follow the trip.', at: iso(now - 3 * 60_000) });
  // A big job over several days, paid in 3 parts (₦2,000,000 minus the ₦25,000 consultation that counts towards it).
  const renoStart = new Date(now - 2 * DAY);
  renoStart.setHours(8, 0, 0, 0);
  const renoTotal = 2_000_000 - 25_000;
  const [r1, r2, r3] = splitParts(renoTotal, 3);
  const reno: Job = {
    ...past('job_demo_reno', 'art_buildpro', 'painter', 'Full flat renovation', 0, 2_000_000, {}),
    description: 'Three-bedroom flat: repaint every room, retile the kitchen and both bathrooms, new POP ceiling in the living room.',
    requestKind: 'project',
    days: 6,
    workerId: 'wk_bp_1',
    window: windowForDays({ start: renoStart.toISOString(), end: new Date(renoStart.getTime() + 9 * 3_600_000).toISOString() }, 6),
    size: 'large',
    status: 'in_progress',
    escrow: { state: 'held', amount: r2, fundedAt: iso(now - DAY), paymentRef: 'ESC_reno_p2' },
    enRouteAt: iso(renoStart.getTime() - 1_800_000),
    startedAt: renoStart.toISOString(),
    proof: undefined,
    fees: [{ id: 'fee_reno', type: 'consultancy', amount: 25_000, status: 'released', pool: emptyPool(), upfront: true, credit: true, paidAt: iso(now - 6 * DAY), releasedAt: iso(now - 5 * DAY), toArtisan: 20_000, commission: 5_000 }],
    payPlan: {
      chosenAt: iso(now - 3 * DAY),
      parts: [
        { id: 'part_reno_1', n: 1, amount: r1, status: 'released', paidAt: iso(now - 3 * DAY), reference: 'ESC_reno_p1', askedAt: iso(now - DAY - 3_600_000), askNote: 'All rooms scraped and the first coat of paint is on.', releasedAt: iso(now - DAY), toArtisan: Math.round(r1 * 0.8), commission: Math.round(r1 * 0.2) },
        { id: 'part_reno_2', n: 2, amount: r2, status: 'held', paidAt: iso(now - DAY), reference: 'ESC_reno_p2', askedAt: iso(now - 2 * 3_600_000), askNote: 'Kitchen and both bathrooms tiled. Living room POP ceiling is up.' },
        { id: 'part_reno_3', n: 3, amount: r3, status: 'due' },
      ],
    },
    dayUpdates: [
      { id: 'day_reno_1', day: 1, at: iso(renoStart.getTime() + 8 * 3_600_000), note: 'Walls scraped and patched in all rooms. Floors covered.', photo: { id: 'ph_reno_1', uri: demoWorkPhoto('painter', 0, 'sky', 'Day 1'), purpose: 'proof_of_work', capturedAt: iso(renoStart.getTime() + 8 * 3_600_000), loggedBy: 'art_buildpro' } },
      { id: 'day_reno_2', day: 2, at: iso(renoStart.getTime() + DAY + 8 * 3_600_000), note: 'First coat on. Kitchen tiles laid; bathrooms started.', photo: { id: 'ph_reno_2', uri: demoWorkPhoto('tiler', 1, 'sky', 'Day 2'), purpose: 'proof_of_work', capturedAt: iso(renoStart.getTime() + DAY + 8 * 3_600_000), loggedBy: 'art_buildpro' } },
    ],
    timeline: [
      { at: iso(now - 7 * DAY), label: 'Request sent to BuildPro Services', by: 'customer' },
      { at: iso(now - 6 * DAY), label: 'Consultation fee of ₦25,000 paid into Sleek Protect Pay', by: 'customer' },
      { at: iso(now - 4 * DAY), label: 'Price locked at ₦2,000,000', by: 'customer' },
      { at: iso(now - 3 * DAY), label: `Part 1 of 3 (₦${r1.toLocaleString('en-NG')}) paid into Sleek Protect Pay`, by: 'customer' },
      { at: renoStart.toISOString(), label: 'Artisan started work', by: 'artisan' },
      { at: iso(now - DAY), label: 'Stage 1 approved: part 1 released to the artisan', by: 'customer' },
      { at: iso(now - 2 * 3_600_000), label: 'Stage 2 done. Artisan asked for part 3', by: 'artisan' },
    ],
  };
  messages.push({ id: 'msg_reno1', jobId: reno.id, from: 'system', kind: 'system', text: 'This job takes 6 working days. You’ll get an update each day. The ₦25,000 consultation comes off the price.', at: iso(now - 4 * DAY) });
  messages.push({ id: 'msg_reno2', jobId: reno.id, from: 'system', kind: 'system', text: 'Stage 2 of 3 is done. Check the work, then pay part 3 to keep going. Work pauses until it’s paid.', at: iso(now - 2 * 3_600_000) });
  return { jobs: [reno, enroute, ac, upcoming, ...history], messages };
}

export function seedDisputes(): Dispute[] {
  const at = iso(Date.now() - 54 * DAY);
  return [
    {
      id: 'dsp_hist_wardrobe',
      jobId: 'job_hist_wardrobe',
      openedBy: 'customer',
      reason: 'poor_quality',
      details: 'One door still does not close fully after the rehang.',
      evidence: [],
      status: 'resolved',
      openedAt: at,
      artisanResponse: 'The frame itself is warped; I fixed the hinges as agreed.',
      resolution: { outcome: 'split', artisanShare: 0.5, note: 'Hinges were fixed, but the agreed result (doors closing) was not fully reached. Split 50/50.', by: 'adm_sleek', at: iso(Date.now() - 52 * DAY) },
    },
  ];
}

export function seedCustomerReviews(): CustomerReview[] {
  return [{ id: 'crev_hist_brakes', jobId: 'job_hist_brakes', customerId: DEMO_CUSTOMER_ID, artisanId: DEMO_ARTISAN_ID, professionalism: 5, clarity: 4, payment: 5, comment: 'Clear about the problem and approved quickly.', at: iso(Date.now() - 17 * DAY) }];
}

export function emptyJobDraft(): Pick<Job, 'pricePool' | 'escrow' | 'issuePhotos'> {
  return { pricePool: emptyPool(), escrow: { state: 'none', amount: 0 }, issuePhotos: [] };
}

// ---------------------------------------------------------------------------
// Sleek Services catalogue
// ---------------------------------------------------------------------------

export const SERVICE_ITEMS: ServiceItem[] = [
  // Tools & materials
  { id: 'p_multimeter', kind: 'product', name: 'Digital Multimeter', group: 'Tools', icon: 'speedometer-outline', price: 8500, listPrice: 11000, unit: 'each', description: 'Auto-ranging multimeter for voltage, current and continuity tests.', vendor: 'Alaba Tools Hub', vendorArea: 'Ojo, Lagos', stock: 40, relatedCategoryIds: ['electrician', 'auto_electrician', 'ac_tech'] },
  { id: 'p_cable', kind: 'product', name: '2.5mm Copper Cable (100m)', group: 'Materials', icon: 'git-network-outline', price: 38000, listPrice: 45000, unit: 'roll', description: 'Pure copper single-core cable, SON certified.', vendor: 'Coleman Direct', vendorArea: 'Ikeja, Lagos', stock: 25, relatedCategoryIds: ['electrician'] },
  { id: 'p_paint', kind: 'product', name: 'Emulsion Paint (20L)', group: 'Materials', icon: 'color-palette-outline', price: 32000, listPrice: 36500, unit: 'bucket', description: 'Interior matt emulsion. 40+ colours available.', vendor: 'Dulux Partner Store', vendorArea: 'Lekki, Lagos', stock: 60, relatedCategoryIds: ['painter'] },
  { id: 'p_pipe', kind: 'product', name: 'PVC Pipe & Fittings Kit', group: 'Materials', icon: 'water-outline', price: 14500, listPrice: 17000, unit: 'kit', description: '1/2" and 3/4" pipes, elbows, tees and tape.', vendor: 'PlumbMart', vendorArea: 'Surulere, Lagos', stock: 35, relatedCategoryIds: ['plumber'] },
  { id: 'p_cleaning_kit', kind: 'product', name: 'Pro Cleaning Kit', group: 'Supplies', icon: 'sparkles-outline', price: 12000, listPrice: 15000, unit: 'kit', description: 'Mop, microfibre cloths, disinfectant, degreaser and gloves.', vendor: 'CleanCo Supplies', vendorArea: 'Yaba, Lagos', stock: 80, relatedCategoryIds: ['cleaner', 'deep_cleaning'] },
  { id: 'p_toolbox', kind: 'product', name: '108-piece Mechanic Toolbox', group: 'Tools', icon: 'construct-outline', price: 42000, listPrice: 55000, unit: 'set', description: 'Sockets, spanners, ratchets and screwdrivers in a steel case.', vendor: 'Ladipo Spares', vendorArea: 'Mushin, Lagos', stock: 15, relatedCategoryIds: ['mechanic'] },
  { id: 'p_engine_oil', kind: 'product', name: 'Engine Oil 5W-30 (4 litres)', group: 'Parts', icon: 'water-outline', price: 19500, listPrice: 22000, unit: 'can', description: 'Fully synthetic engine oil for petrol cars.', vendor: 'Ladipo Spares', vendorArea: 'Mushin, Lagos', stock: 40, relatedCategoryIds: ['mechanic'] },
  { id: 'p_engine_oil_b', kind: 'product', name: 'Engine Oil 5W-30 (4 litres)', group: 'Parts', icon: 'water-outline', price: 17800, listPrice: 21000, unit: 'can', description: 'Fully synthetic engine oil, sealed can.', vendor: 'Alaba Tools Hub', vendorArea: 'Ojo, Lagos', stock: 25, relatedCategoryIds: ['mechanic'] },
  { id: 'p_oil_filter', kind: 'product', name: 'Oil Filter (Toyota Corolla)', group: 'Parts', icon: 'funnel-outline', price: 3500, listPrice: 4200, unit: 'each', description: 'OEM-spec oil filter, 2009–2018 models.', vendor: 'Ladipo Spares', vendorArea: 'Mushin, Lagos', stock: 60, relatedCategoryIds: ['mechanic'] },
  { id: 'p_brake_pads', kind: 'product', name: 'Brake Pads (Toyota Corolla)', group: 'Parts', icon: 'car-outline', price: 16000, listPrice: 19500, unit: 'set', description: 'Front ceramic brake pads, 2009–2018 models.', vendor: 'Ladipo Spares', vendorArea: 'Mushin, Lagos', stock: 30, relatedCategoryIds: ['mechanic'] },
  { id: 'p_fabric', kind: 'product', name: 'Ankara Fabric (6 yards)', group: 'Materials', icon: 'shirt-outline', price: 9000, listPrice: 10500, unit: 'pack', description: 'Premium wax print. Many designs.', vendor: 'Balogun Market Partners', vendorArea: 'Lagos Island', stock: 100, relatedCategoryIds: ['tailor'] },
  { id: 'p_tiles', kind: 'product', name: 'Floor Tiles 60×60 (per m²)', group: 'Materials', icon: 'grid-outline', price: 7800, listPrice: 9000, unit: 'm²', description: 'Polished porcelain tiles.', vendor: 'TileWorld', vendorArea: 'Ajah, Lagos', stock: 500, relatedCategoryIds: ['tiler'] },
  { id: 'p_ac_gas', kind: 'product', name: 'R410A Refrigerant Gas', group: 'Parts', icon: 'snow-outline', price: 28000, listPrice: 32000, unit: 'cylinder', description: '11.3kg cylinder for split AC units.', vendor: 'CoolAir Parts', vendorArea: 'Ikeja, Lagos', stock: 20, relatedCategoryIds: ['ac_tech'] },
  // Rentals
  { id: 'r_car', kind: 'rental', name: 'Toyota Camry with Driver', group: 'Vehicles', icon: 'car-sport-outline', price: 45000, unit: 'day', deposit: 50000, description: 'Clean AC car with a verified driver. Fuel not included.', vendor: 'Sleek Mobility', vendorArea: 'Lagos', stock: 8, relatedCategoryIds: ['driver'] },
  { id: 'r_bus', kind: 'rental', name: '18-seater Bus', group: 'Vehicles', icon: 'bus-outline', price: 85000, unit: 'day', deposit: 80000, description: 'For events and staff movement, with driver.', vendor: 'Sleek Mobility', vendorArea: 'Lagos', stock: 3, relatedCategoryIds: [] },
  { id: 'r_generator', kind: 'rental', name: '20kVA Soundproof Generator', group: 'Power', icon: 'battery-charging-outline', price: 60000, unit: 'day', deposit: 100000, description: 'Diesel generator for events. Delivery & setup included.', vendor: 'PowerHire NG', vendorArea: 'Ikeja, Lagos', stock: 5, relatedCategoryIds: ['generator_tech'] },
  { id: 'r_chairs', kind: 'rental', name: 'Event Chairs (×50)', group: 'Events', icon: 'people-outline', price: 15000, unit: 'day', deposit: 20000, description: 'Plastic chairs with covers, set of 50.', vendor: 'Owambe Rentals', vendorArea: 'Surulere, Lagos', stock: 20, relatedCategoryIds: ['decorator', 'ushers'] },
  { id: 'r_canopy', kind: 'rental', name: 'Canopy / Tent (100 guests)', group: 'Events', icon: 'umbrella-outline', price: 35000, unit: 'day', deposit: 40000, description: 'Includes installation and removal.', vendor: 'Owambe Rentals', vendorArea: 'Surulere, Lagos', stock: 10, relatedCategoryIds: ['decorator'] },
  { id: 'r_stage', kind: 'rental', name: 'Event Stage 8×4m', group: 'Events', icon: 'easel-outline', price: 120000, unit: 'day', deposit: 150000, description: 'Modular stage with skirting and steps.', vendor: 'StageCraft', vendorArea: 'Victoria Island, Lagos', stock: 2, relatedCategoryIds: ['decorator', 'dj', 'mc'] },
  { id: 'r_camera', kind: 'rental', name: 'Canon R6 + 24–70mm Lens', group: 'Media', icon: 'camera-outline', price: 30000, unit: 'day', deposit: 250000, description: 'Full-frame mirrorless kit with 2 batteries and cards.', vendor: 'LensHire Lagos', vendorArea: 'Ikeja, Lagos', stock: 4, relatedCategoryIds: ['photographer', 'videographer'] },
  { id: 'r_speakers', kind: 'rental', name: 'PA Speakers & Mixer Set', group: 'Media', icon: 'musical-notes-outline', price: 50000, unit: 'day', deposit: 80000, description: '2 active speakers, 2 wireless mics, 8-channel mixer.', vendor: 'SoundBox', vendorArea: 'Lekki, Lagos', stock: 6, relatedCategoryIds: ['dj', 'sound_engineer', 'mc'] },
  { id: 'r_scaffold', kind: 'rental', name: 'Scaffolding Set', group: 'Construction', icon: 'construct-outline', price: 20000, unit: 'day', deposit: 60000, description: '6m scaffolding tower with safety rails.', vendor: 'BuildHire', vendorArea: 'Ikorodu, Lagos', stock: 7, relatedCategoryIds: ['painter', 'roofer', 'mason'] },
  { id: 'r_pressure', kind: 'rental', name: 'Pressure Washer', group: 'Construction', icon: 'water-outline', price: 12000, unit: 'day', deposit: 30000, description: 'Electric 2000W pressure washer.', vendor: 'BuildHire', vendorArea: 'Ikorodu, Lagos', stock: 9, relatedCategoryIds: ['cleaner', 'car_wash', 'deep_cleaning'] },
  { id: 'r_wedding_car', kind: 'rental', name: 'Wedding Car (Mercedes E-Class) with Driver', group: 'Vehicles', icon: 'car-sport-outline', price: 85000, unit: 'day', deposit: 50000, description: 'Decorated on request. Driver and fuel within Lagos included.', vendor: 'Sleek Mobility', vendorArea: 'Lagos', stock: 3, relatedCategoryIds: ['wedding_planner', 'event_planner', 'chauffeur'] },
  { id: 'r_pickup', kind: 'rental', name: 'Pickup Truck (self-drive)', group: 'Vehicles', icon: 'bus-outline', price: 45000, unit: 'day', deposit: 100000, description: 'Toyota Hilux. Valid driver’s licence needed at pickup.', vendor: 'Sleek Mobility', vendorArea: 'Lagos', stock: 2, relatedCategoryIds: ['movers', 'haulage'] },
  { id: 'r_tables', kind: 'rental', name: 'Banquet Tables & Covers (×10)', group: 'Events', icon: 'grid-outline', price: 15000, unit: 'day', deposit: 20000, description: 'Round tables for 10 guests each, with white covers.', vendor: 'Owambe Rentals', vendorArea: 'Surulere, Lagos', stock: 12, relatedCategoryIds: ['event_planner', 'decorator', 'caterer'] },
  { id: 'r_chafing', kind: 'rental', name: 'Chafing Dishes (×6)', group: 'Events', icon: 'restaurant-outline', price: 12000, unit: 'day', deposit: 15000, description: 'Stainless food warmers with fuel holders.', vendor: 'Owambe Rentals', vendorArea: 'Surulere, Lagos', stock: 8, relatedCategoryIds: ['caterer', 'party_jollof', 'small_chops'] },
  // Catering: for chefs, cooks and event kitchens
  { id: 'r_burners', kind: 'rental', name: 'Industrial Gas Burners (×2)', group: 'Catering', icon: 'flame-outline', price: 10000, unit: 'day', deposit: 15000, description: 'Two high-pressure burners with hoses and regulators. Gas not included.', vendor: 'Owambe Rentals', vendorArea: 'Surulere, Lagos', stock: 10, relatedCategoryIds: ['chef', 'culinary', 'caterer', 'party_jollof'] },
  { id: 'r_pots', kind: 'rental', name: 'Big Cooking Pots (50–100 litres, ×3)', group: 'Catering', icon: 'restaurant-outline', price: 12000, unit: 'day', deposit: 20000, description: 'Heavy pots for jollof, stew and soups for a crowd.', vendor: 'Owambe Rentals', vendorArea: 'Surulere, Lagos', stock: 8, relatedCategoryIds: ['chef', 'culinary', 'caterer', 'party_jollof', 'local_dishes'] },
  { id: 'r_coolers', kind: 'rental', name: 'Coolers & Ice Chests (×4)', group: 'Catering', icon: 'snow-outline', price: 8000, unit: 'day', deposit: 10000, description: 'Keeps drinks cold and food fresh all day.', vendor: 'Owambe Rentals', vendorArea: 'Surulere, Lagos', stock: 12, relatedCategoryIds: ['caterer', 'bartender', 'chef'] },
  { id: 'p_food_packs', kind: 'product', name: 'Takeaway Food Packs (×100)', group: 'Catering', icon: 'cube-outline', price: 9500, unit: 'pack', description: 'Sturdy packs with lids, spoons and serviettes for 100 guests.', vendor: 'Owambe Rentals', vendorArea: 'Surulere, Lagos', stock: 40, relatedCategoryIds: ['caterer', 'chef', 'culinary', 'party_jollof'] },
  { id: 'r_led', kind: 'rental', name: 'LED Screen 3×2m', group: 'Media', icon: 'tv-outline', price: 120000, unit: 'day', deposit: 150000, description: 'Outdoor-bright screen, set up and operated by a technician.', vendor: 'Owambe Rentals', vendorArea: 'Surulere, Lagos', stock: 2, relatedCategoryIds: ['event_planner', 'live_streaming', 'dj'] },
  { id: 'r_projector', kind: 'rental', name: 'Projector + 100" Screen', group: 'Media', icon: 'easel-outline', price: 18000, unit: 'day', deposit: 40000, description: 'Full HD projector with HDMI cables and tripod screen.', vendor: 'LensHire Lagos', vendorArea: 'Ikeja, Lagos', stock: 4, relatedCategoryIds: ['photographer', 'videographer', 'event_planner'] },
  { id: 'r_drone', kind: 'rental', name: 'DJI Drone with Pilot', group: 'Media', icon: 'airplane-outline', price: 70000, unit: 'day', deposit: 100000, description: 'Licensed pilot included. Not for restricted airspace.', vendor: 'LensHire Lagos', vendorArea: 'Ikeja, Lagos', stock: 2, relatedCategoryIds: ['drone', 'videographer', 'photographer'] },
  { id: 'r_inverter', kind: 'rental', name: '5kVA Inverter + Batteries', group: 'Power', icon: 'battery-charging-outline', price: 25000, unit: 'day', deposit: 80000, description: 'Silent backup for events or a few days without light.', vendor: 'PowerHire NG', vendorArea: 'Ikeja, Lagos', stock: 5, relatedCategoryIds: ['solar_installer', 'event_planner'] },
  { id: 'r_mixer', kind: 'rental', name: 'Concrete Mixer', group: 'Construction', icon: 'construct-outline', price: 15000, unit: 'day', deposit: 50000, description: 'Diesel half-bag mixer.', vendor: 'BuildHire', vendorArea: 'Ikorodu, Lagos', stock: 4, relatedCategoryIds: ['mason', 'building_contractor', 'concrete_casting'] },
  { id: 'r_ladder', kind: 'rental', name: 'Extension Ladder (8m)', group: 'Construction', icon: 'trending-up-outline', price: 4000, unit: 'day', deposit: 15000, description: 'Aluminium, with non-slip feet.', vendor: 'BuildHire', vendorArea: 'Ikorodu, Lagos', stock: 10, relatedCategoryIds: ['painter', 'electrician', 'roofer', 'window_cleaning'] },
];

export function serviceItem(id: string): ServiceItem | undefined {
  return SERVICE_ITEMS.find((x) => x.id === id);
}

// ---------------------------------------------------------------------------
// Sleek Services sellers and riders
// ---------------------------------------------------------------------------

export const DEMO_SELLER_ID = 'sel_ladipo';

const SELLER_OWNERS: Record<string, { name: string; phone: string; email: string }> = {
  'Ladipo Spares': { name: 'Chidi Okafor', phone: '+2348000000004', email: 'chidi@ladipospares.ng' },
  'Alaba Tools Hub': { name: 'Emeka Nwosu', phone: '+2348000000101', email: 'sales@alabatools.ng' },
  'Coleman Direct': { name: 'Bisi Adeyemi', phone: '+2348000000102', email: 'bisi@colemandirect.ng' },
  'Dulux Partner Store': { name: 'Kemi Lawal', phone: '+2348000000103', email: 'kemi@paintpartner.ng' },
  PlumbMart: { name: 'Yusuf Bello', phone: '+2348000000104', email: 'yusuf@plumbmart.ng' },
  'CleanCo Supplies': { name: 'Ngozi Eze', phone: '+2348000000105', email: 'ngozi@cleanco.ng' },
  'Balogun Market Partners': { name: 'Funmi Ajayi', phone: '+2348000000106', email: 'funmi@balogunpartners.ng' },
  TileWorld: { name: 'Segun Ojo', phone: '+2348000000107', email: 'segun@tileworld.ng' },
  'CoolAir Parts': { name: 'Ibrahim Musa', phone: '+2348000000108', email: 'ibrahim@coolair.ng' },
  'Sleek Mobility': { name: 'Tayo Bankole', phone: '+2348000000109', email: 'fleet@sleekmobility.ng' },
  'PowerHire NG': { name: 'Dayo Coker', phone: '+2348000000110', email: 'dayo@powerhire.ng' },
  'Owambe Rentals': { name: 'Bukola Oni', phone: '+2348000000111', email: 'bookings@owambe.ng' },
  StageCraft: { name: 'Uche Obi', phone: '+2348000000112', email: 'uche@stagecraft.ng' },
  'LensHire Lagos': { name: 'Ada Nnaji', phone: '+2348000000113', email: 'ada@lenshire.ng' },
  SoundBox: { name: 'Tobi Ilesanmi', phone: '+2348000000114', email: 'tobi@soundbox.ng' },
  BuildHire: { name: 'Gbenga Ayo', phone: '+2348000000115', email: 'gbenga@buildhire.ng' },
};

export const sellerIdFor = (vendor: string) => (vendor === 'Ladipo Spares' ? DEMO_SELLER_ID : `sel_${vendor.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`);

export function seedSellers(): Seller[] {
  const vendors = [...new Set(SERVICE_ITEMS.map((i) => i.vendor))];
  return vendors.map((v, i) => {
    const area = SERVICE_ITEMS.find((x) => x.vendor === v)!.vendorArea;
    const o = SELLER_OWNERS[v] ?? { name: 'Sleek Seller', phone: `+234800000${String(200 + i).padStart(4, '0')}`, email: 'seller@example.ng' };
    return {
      id: sellerIdFor(v),
      role: 'seller',
      name: o.name,
      businessName: v,
      phone: o.phone,
      email: o.email,
      area: area.split(',')[0],
      city: 'Lagos',
      joinedAt: new Date(Date.now() - (60 + i * 9) * 86_400_000).toISOString(),
      identity: { nin: 'passed', ninLast4: String(4100 + i * 7).slice(-4), liveness: 'passed', faceMatch: 'passed', faceMatchScore: 0.9 + (i % 5) / 100, verifiedAt: new Date(Date.now() - (58 + i * 9) * 86_400_000).toISOString(), postReview: 'confirmed' },
      cacNumber: `RC ${1203400 + i * 311}`,
      storeLive: true,
      avatarColor: ['#0EA5E9', '#0284C7', '#0B3D91', '#0369A1'][i % 4],
      payoutAccount: { bankName: ['GTBank', 'Access Bank', 'Zenith Bank', 'UBA'][i % 4], accountNumberLast4: String(3000 + i * 13).slice(-4), accountName: o.name, verified: true },
      /** Demo data: each seller's own delivery fee. */
      deliveryFee: [2500, 2000, 3000, 1500][i % 4],
    } satisfies Seller;
  });
}

export function seedProducts(): ServiceItem[] {
  return SERVICE_ITEMS.map((i) => ({ ...i, sellerId: sellerIdFor(i.vendor), status: 'live' as const }));
}

export const DEMO_RIDER_ID = 'rd_musa';

export const RIDERS: Rider[] = [
  { id: 'rd_musa', name: 'Musa Abdullahi', phone: '+2348000000201', bike: 'Bajaj Boxer', plate: 'LSR 412 KJ', rating: 4.9 },
  { id: 'rd_kunle', name: 'Kunle Adebayo', phone: '+2348000000202', bike: 'TVS HLX', plate: 'KJA 228 EP', rating: 4.8 },
  { id: 'rd_ifeanyi', name: 'Ifeanyi Okoro', phone: '+2348000000203', bike: 'Honda Ace', plate: 'APP 905 XY', rating: 4.7 },
];

/** Delivery partner accounts behind the riders (already verified). */
export function seedCouriers(): Courier[] {
  const t = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
  const vehicles: Courier['vehicle'][] = [
    { type: 'motorbike', plate: 'LSR 412 KJ', licence: 'LAG-DL-48213' },
    { type: 'motorbike', plate: 'KJA 228 EP', licence: 'LAG-DL-55120' },
    { type: 'van', plate: 'APP 905 XY', licence: 'LAG-DL-60984' },
  ];
  return RIDERS.map((r, i) => ({
    id: r.id,
    role: 'rider',
    name: r.name,
    phone: r.phone,
    email: `${r.name.split(' ')[0].toLowerCase()}.rider@example.com`,
    area: ['Yaba', 'Surulere', 'Ikeja'][i],
    city: 'Lagos',
    joinedAt: t(80 - i * 10),
    identity: { nin: 'passed', ninLast4: String(5100 + i * 37).slice(-4), liveness: 'passed', faceMatch: 'passed', faceMatchScore: 0.93, verifiedAt: t(79 - i * 10), postReview: 'confirmed' },
    guarantor: { name: 'Alhaji Sule Bello', phone: `+23481300000${i}0`, relationship: 'Former employer', occupation: 'Transport union chairman', status: 'confirmed', confirmedAt: t(78 - i * 10) },
    vehicle: vehicles[i],
    online: i !== 2,
    activatedAt: t(78 - i * 10),
    payoutAccount: { bankName: ['Opay', 'Moniepoint', 'GTBank'][i], accountNumberLast4: String(2200 + i * 41).slice(-4), accountName: r.name.toUpperCase(), verified: true },
    avatarColor: ['#0284C7', '#0B3D91', '#0EA5E9'][i],
    rating: r.rating,
    deliveries: [412, 268, 133][i],
    phoneVerified: true,
    emailVerified: true,
  }));
}
