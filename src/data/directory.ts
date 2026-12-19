import type { Artisan, Review, TradeFees } from '../domain/types';
import { seedReviews } from './seed';
import { defaultFeeType } from './categories';
import { CATEGORIES } from './categories';
import { ALL_CITIES, cityInfo, type CityInfo } from './locations';
import { BANK_NAMES } from './banks';
import { demoShop } from './shop';

/**
 * Demo directory: two verified artisans for every trade, placed in cities that
 * suit the trade, with names common in that part of Nigeria. Generated the
 * same way every time, so ids are stable.
 */

type Region = 'yoruba' | 'igbo' | 'hausa' | 'delta' | 'middle';

const REGION_OF_STATE: Record<string, Region> = {
  Lagos: 'yoruba', Ogun: 'yoruba', Oyo: 'yoruba', Osun: 'yoruba', Ondo: 'yoruba', Ekiti: 'yoruba', Kwara: 'yoruba',
  Abia: 'igbo', Anambra: 'igbo', Ebonyi: 'igbo', Enugu: 'igbo', Imo: 'igbo',
  Rivers: 'delta', Bayelsa: 'delta', 'Akwa Ibom': 'delta', 'Cross River': 'delta', Edo: 'delta', Delta: 'delta',
  Kano: 'hausa', Kaduna: 'hausa', Katsina: 'hausa', Jigawa: 'hausa', Sokoto: 'hausa', Kebbi: 'hausa', Zamfara: 'hausa', Bauchi: 'hausa', Gombe: 'hausa', Yobe: 'hausa', Borno: 'hausa', Adamawa: 'hausa', Niger: 'hausa',
  Benue: 'middle', Plateau: 'middle', Nasarawa: 'middle', Kogi: 'middle', Taraba: 'middle', FCT: 'middle',
};

const NAMES: Record<Region, { m: string[]; f: string[]; last: string[] }> = {
  yoruba: {
    m: ['Adebayo', 'Olumide', 'Segun', 'Kunle', 'Gbenga', 'Kayode', 'Dele', 'Lanre', 'Niyi', 'Tobi', 'Ayodele', 'Babatunde', 'Rotimi', 'Seun', 'Wale', 'Bolaji', 'Damilare', 'Ibukun'],
    f: ['Funke', 'Yetunde', 'Kemi', 'Folake', 'Bukola', 'Titilayo', 'Ronke', 'Omolara', 'Temitope', 'Abike', 'Iyabo', 'Toyin', 'Bimpe', 'Remi', 'Simisola', 'Adunni'],
    last: ['Adeyemi', 'Balogun', 'Ogunbiyi', 'Afolabi', 'Olawale', 'Ojo', 'Akinola', 'Oyelaran', 'Adewale', 'Ogundipe', 'Olaniyan', 'Alabi', 'Ayinde', 'Odukoya', 'Salami', 'Oyewole', 'Akande', 'Adeleke', 'Oladipo', 'Fagbemi'],
  },
  igbo: {
    m: ['Chukwuemeka', 'Obinna', 'Chinedu', 'Ikenna', 'Uchenna', 'Nnamdi', 'Chidi', 'Ifeanyi', 'Okechukwu', 'Tochukwu', 'Ebuka', 'Somto', 'Chibuike', 'Chijioke', 'Ugochukwu', 'Kenechukwu'],
    f: ['Adaeze', 'Nneka', 'Chiamaka', 'Ifeoma', 'Uche', 'Ebere', 'Chinyere', 'Obiageli', 'Ogechi', 'Nkechi', 'Oluchi', 'Ujunwa', 'Chidinma', 'Amarachi'],
    last: ['Okonkwo', 'Nwosu', 'Obi', 'Okeke', 'Nwachukwu', 'Chukwu', 'Onyeka', 'Ibe', 'Okoro', 'Anyanwu', 'Nnaji', 'Ugwu', 'Udeh', 'Ezeh', 'Agu', 'Onwuka', 'Okoye', 'Nwankwo', 'Eze', 'Mbah'],
  },
  hausa: {
    m: ['Abubakar', 'Usman', 'Aliyu', 'Sani', 'Yusuf', 'Haruna', 'Abdullahi', 'Umar', 'Nasiru', 'Kabiru', 'Shehu', 'Garba', 'Mustapha', 'Bashir', 'Idris', 'Yakubu', 'Ahmad', 'Jamilu'],
    f: ['Fatima', 'Zainab', 'Hauwa', 'Amina', 'Hadiza', 'Maryam', 'Khadija', 'Halima', 'Rukayya', 'Safiya', 'Bilkisu', 'Hafsat', 'Jamila', 'Asmau', 'Zulai'],
    last: ['Bello', 'Musa', 'Yusuf', 'Sani', 'Garba', 'Danjuma', 'Lawal', 'Mohammed', 'Ibrahim', 'Aliyu', 'Usman', 'Suleiman', 'Dikko', 'Kabir', 'Tanko', 'Adamu', 'Gambo', 'Haruna', 'Yahaya', 'Isa'],
  },
  delta: {
    m: ['Tamuno', 'Ubong', 'Etim', 'Osaro', 'Osagie', 'Efosa', 'Oghenekaro', 'Tega', 'Preye', 'Tonye', 'Boma', 'Ifiok', 'Aniekan', 'Edet', 'Ita', 'Ebiye'],
    f: ['Ebiere', 'Imaobong', 'Uduak', 'Ekaette', 'Osasere', 'Itohan', 'Eseosa', 'Oghenetega', 'Tari', 'Arit', 'Mfon', 'Efe', 'Ivie', 'Ibiere'],
    last: ['Ekpo', 'Bassey', 'Udoh', 'Akpan', 'Okon', 'Inyang', 'Effiong', 'Amadi', 'Briggs', 'Dappa', 'Omoregie', 'Ehigiator', 'Edosa', 'Iyamu', 'Okoh', 'Ogbe', 'Odion', 'Tobi', 'Ikiriko', 'Ebi'],
  },
  middle: {
    m: ['Terver', 'Aondona', 'Msughter', 'Iorwuese', 'Gyang', 'Danladi', 'Joshua', 'Samuel', 'Emmanuel', 'Yohanna', 'Barnabas', 'Ochai', 'Agbo', 'Davou'],
    f: ['Doosuur', 'Mnena', 'Ngodoo', 'Kaneng', 'Naomi', 'Rifkatu', 'Lydia', 'Esther', 'Comfort', 'Ladi', 'Hannatu', 'Ojoma', 'Ene'],
    last: ['Tersoo', 'Iorliam', 'Agber', 'Kwaghga', 'Gyang', 'Pam', 'Dung', 'Bot', 'Choji', 'Dakwak', 'Audu', 'Agbo', 'Onoja', 'Adah', 'Ochai', 'Yohanna', 'Danladi', 'Akaa'],
  },
};

/** Trades with a natural home. Artisan 1 goes to the first city, artisan 2 to the second. */
const HOME: Record<string, [string, string]> = {
  aso_oke: ['Iseyin', 'Ilorin'], adire: ['Abeokuta', 'Ibadan'], fish_smoking: ['Yenagoa', 'Port Harcourt'], boat_transport: ['Lagos', 'Yenagoa'],
  fish_farming: ['Abeokuta', 'Warri'], poultry: ['Ota', 'Ibadan'], farm_labour: ['Makurdi', 'Minna'], tractor: ['Kaduna', 'Gboko'], agronomist: ['Jos', 'Makurdi'],
  irrigation: ['Kano', 'Hadejia'], piggery: ['Jos', 'Makurdi'], arabic_quran: ['Kano', 'Sokoto'], suya: ['Kano', 'Abuja'], local_drinks: ['Kaduna', 'Abuja'],
  woodcarver: ['Benin City', 'Awka'], blacksmith: ['Kano', 'Awka'], potter: ['Bida', 'Abuja'], goldsmith: ['Bida', 'Kano'], leather_goods: ['Kano', 'Sokoto'],
  bead_maker: ['Benin City', 'Abeokuta'], cultural_dancers: ['Ibadan', 'Enugu'], talking_drummer: ['Osogbo', 'Ibadan'], alaga: ['Lagos', 'Abeokuta'],
  omugwo: ['Onitsha', 'Owerri'], clearing_agent: ['Lagos', 'Port Harcourt'], haulage: ['Kano', 'Lagos'], diesel_delivery: ['Port Harcourt', 'Lagos'],
  car_papers: ['Lagos', 'Abuja'], land_documents: ['Lagos', 'Abuja'], visa_agent: ['Abuja', 'Lagos'], tour_guide: ['Calabar', 'Jos'], ambulance: ['Lagos', 'Abuja'],
  keke_repair: ['Onitsha', 'Kano'], truck_mechanic: ['Kano', 'Onitsha'], cane_furniture: ['Calabar', 'Lagos'], swimming_coach: ['Lagos', 'Abuja'],
  native_wear: ['Kano', 'Aba'], shoe_shine: ['Lagos', 'Abuja'], cobbler: ['Aba', 'Kano'], tailor: ['Aba', 'Lagos'], gele: ['Lagos', 'Ibadan'],
  grinding: ['Ibadan', 'Enugu'], local_dishes: ['Enugu', 'Lagos'], party_jollof: ['Lagos', 'Port Harcourt'], butcher: ['Kano', 'Lagos'],
  crane_hire: ['Port Harcourt', 'Lagos'], forklift: ['Lagos', 'Kano'], tipper: ['Abuja', 'Lagos'], water_tanker: ['Abuja', 'Lagos'], gateman: ['Abuja', 'Lagos'],
  pos_agent: ['Lagos', 'Kano'], borehole: ['Abuja', 'Kaduna'], solar_installer: ['Abuja', 'Kano'], gas_refill: ['Lagos', 'Port Harcourt'],
};

/** Busy cities get more artisans. Artisan 1 cycles through these. */
const HUBS = ['Lagos', 'Abuja', 'Lagos', 'Port Harcourt', 'Lagos', 'Abuja', 'Ibadan', 'Kano', 'Lagos', 'Enugu', 'Benin City', 'Abuja', 'Kaduna', 'Lagos', 'Abeokuta', 'Owerri', 'Uyo', 'Warri', 'Jos', 'Ilorin', 'Abuja', 'Asaba', 'Onitsha', 'Aba', 'Akure', 'Calabar', 'Karu', 'Ota'];

const COLORS = ['#0EA5E9', '#0B3D91', '#0284C7', '#1E40AF', '#0369A1', '#2563EB', '#0F766E', '#7C3AED', '#B45309', '#BE185D'];

const h32 = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};
const pick = <T,>(list: T[], seed: string) => list[h32(seed) % list.length];

const PRICE: Record<string, number[]> = { short: [5000, 7000, 8000, 10000, 12000, 15000], normal: [15000, 18000, 20000, 25000, 30000, 40000], large: [60000, 80000, 100000, 150000, 200000, 250000] };

let cache: Artisan[] | null = null;
/** Objects straight from the generator. The store only saves directory artisans that changed. */
export const PRISTINE = new WeakSet<object>();

export function directoryArtisans(): Artisan[] {
  if (cache) return cache;
  const DAY = 86_400_000;
  const now = Date.now();
  const out: Artisan[] = [];
  CATEGORIES.forEach((cat, ci) => {
    const home = HOME[cat.id];
    for (const n of [1, 2] as const) {
      const id = `art_d_${cat.id}_${n}`;
      let city: CityInfo | undefined = home ? cityInfo(home[n - 1]) : undefined;
      if (!city) city = n === 1 ? cityInfo(HUBS[ci % HUBS.length]) : ALL_CITIES[(ci * 7 + 3) % ALL_CITIES.length];
      if (n === 2 && city && out[out.length - 1]?.city === city.name) city = ALL_CITIES[(ci * 11 + 5) % ALL_CITIES.length];
      const c = city!;
      const region = c.name === 'Lagos' || c.name === 'Abuja' ? (['yoruba', 'igbo', 'hausa', 'delta', 'middle'] as Region[])[h32(id) % 5] : REGION_OF_STATE[c.state] ?? 'yoruba';
      const pool = NAMES[region];
      const female = h32(`${id}:g`) % 2 === 0;
      const first = pick(female ? pool.f : pool.m, `${id}:f`);
      const last = pick(pool.last, `${id}:l`);
      const name = `${first} ${last}`;
      const area = c.areas.length ? pick(c.areas, `${id}:a`) : 'Town centre';
      const completed = 8 + (h32(`${id}:c`) % 170);
      const avg = 4.3 + (h32(`${id}:r`) % 66) / 100;
      const count = Math.max(1, Math.round(completed * 0.8));
      const joined = new Date(now - (60 + (h32(`${id}:j`) % 700)) * DAY).toISOString();
      const price = pick(PRICE[cat.defaultSize], `${id}:p`);
      const feeType = defaultFeeType(cat.id);
      const fees: TradeFees = feeType === 'booking' ? { booking: [0, 1000, 1500, 2000][h32(`${id}:b`) % 4] } : feeType === 'inspection' ? { booking: 0, inspection: [3000, 4000, 5000][h32(`${id}:i`) % 3] } : { booking: 0, consultancy: [5000, 7500, 10000][h32(`${id}:k`) % 3] };
      const years = 2 + (h32(`${id}:y`) % 18);
      const bank = pick(BANK_NAMES, `${id}:bank`);
      out.push({
        id,
        role: 'artisan',
        accountType: 'individual',
        name,
        gender: female ? 'female' : 'male',
        phone: `+23490${String(10_000_000 + out.length * 7).slice(-8)}`,
        email: `${first.toLowerCase()}.${last.toLowerCase()}${n}@example.com`,
        bio: `${cat.name} in ${area}, ${c.name}. ${years} years of experience. I explain the work and agree the price before I start, and I clean up after.`,
        area,
        city: c.name,
        yearsExperience: years,
        online: h32(`${id}:o`) % 5 !== 0,
        identity: { nin: 'passed', idType: 'ng_nin', idCountry: 'Nigeria', ninLast4: String(1000 + (h32(`${id}:n`) % 9000)), liveness: 'passed', faceMatch: 'passed', faceMatchScore: 0.9 + (h32(`${id}:fm`) % 9) / 100, verifiedAt: joined, fullNameOnRecord: name, postReview: 'confirmed', docPhotoOk: true },
        skills: [{ categoryId: cat.id, status: 'approved', qualityScore: Math.round((4 + (h32(`${id}:q`) % 10) / 10) * 10) / 10, submittedAt: joined, decidedAt: joined, reviewedBy: 'Sleek Verification' }],
        startingPrices: { [cat.id]: price },
        stats: { completedJobs: completed, cancelledByArtisan: h32(`${id}:x`) % 3, disputesOpened: 0, disputesLost: 0, ruleViolations: 0, ratingSum: Math.round(avg * count * 10) / 10, ratingCount: count, onTimeRate: 0.88 + (h32(`${id}:t`) % 12) / 100 },
        workers: [],
        workingHours: { 0: null, 1: { start: 8, end: 18 }, 2: { start: 8, end: 18 }, 3: { start: 8, end: 18 }, 4: { start: 8, end: 18 }, 5: { start: 8, end: 18 }, 6: { start: 9, end: 15 } },
        joinedAt: joined,
        avatarColor: COLORS[h32(id) % COLORS.length],
        payoutAccount: { bankName: bank, accountNumberLast4: String(1000 + (h32(`${id}:acct`) % 9000)), accountName: name, verified: true },
        fees: { [cat.id]: fees },
        activatedAt: joined,
        phoneVerified: true,
        emailVerified: true,
        guarantor: {
          name: `${pick(pool.m, `${id}:gm`)} ${pick(pool.last, `${id}:gl`)}`,
          phone: `+23491${String(10_000_000 + out.length * 13).slice(-8)}`,
          relationship: pick(['Former employer', 'Trade association chairman', 'Uncle', 'Pastor', 'Imam', 'Landlord', 'Former master (apprenticeship)'], `${id}:rel`),
          occupation: pick(['Business owner', 'Civil servant', 'Teacher', 'Trader', 'Engineer', 'Retired banker', 'Contractor'], `${id}:occ`),
          status: 'confirmed',
          confirmedAt: joined,
          check: 'verified',
          reviewedAt: joined,
          reviewedBy: 'Sleek Verification',
        },
      });
    }
  });
  for (let i = 0; i < out.length; i++) out[i] = { ...out[i], shop: demoShop(out[i]) };
  out.forEach((a) => PRISTINE.add(a));
  cache = out;
  return out;
}

let reviewCache: Review[] | null = null;
/** Sample reviews for the directory artisans, generated the same way every time (not saved). */
export function directoryReviews(): Review[] {
  if (reviewCache) return reviewCache;
  reviewCache = seedReviews(directoryArtisans());
  reviewCache.forEach((r) => PRISTINE.add(r));
  return reviewCache;
}
