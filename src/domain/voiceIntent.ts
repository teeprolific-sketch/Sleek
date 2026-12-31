/**
 * "Go live": turn what a customer says ("my tap is leaking, I need someone now")
 * into a trade, how soon they need it, and whether it's a night job. Runs on the
 * phone with no network. In production the transcript is also sent to Claude
 * (via the Sleek server) for harder cases; this matcher is the fast, offline path
 * and the fallback. Plain descriptions ("someone that repairs TVs") are matched
 * against every trade's description and everyday words (tradeSearch).
 */
import { findTrades } from './tradeSearch';

export type Urgency = 'now' | 'today' | 'tomorrow' | 'this_week' | 'next_week';

export interface DetectedNeed {
  categoryId: string | null;
  /** 0..1: how sure the matcher is. Below ~0.5 the app asks the customer to pick. */
  confidence: number;
  /** Other trades that also fit, best first. */
  alternatives: string[];
  urgency: Urgency;
  /** Emergency words were used (sparking, flooding, burst pipe…). */
  emergency: boolean;
  /** The words that decided the trade (shown to the customer as chips). */
  heard: string[];
}

/** phrase → [categoryId, weight]. Longer, more specific phrases carry more weight. */
const PHRASES: [string, string, number][] = [
  // Power & electrical
  ['no light', 'electrician', 3], ['nepa', 'electrician', 2], ['socket', 'electrician', 3], ['wiring', 'electrician', 3], ['sparking', 'electrician', 4],
  ['bulb', 'electrician', 2], ['fuse', 'electrician', 2], ['switch', 'electrician', 2], ['electric', 'electrician', 2], ['electrician', 'electrician', 6],
  ['light', 'electrician', 1], ['meter', 'meter_installer', 2], ['prepaid meter', 'meter_installer', 4],
  ['generator', 'generator_tech', 5], ['gen', 'generator_tech', 3], ['i better pass my neighbour', 'generator_tech', 4],
  ['inverter', 'inverter_repair', 5], ['solar', 'solar_installer', 5], ['panel', 'solar_installer', 1],
  ['ac', 'ac_tech', 3], ['air condition', 'ac_tech', 5], ['aircon', 'ac_tech', 5], ['not cooling', 'ac_tech', 3], ['gas refill', 'ac_tech', 2],
  ['fridge', 'fridge_tech', 5], ['freezer', 'fridge_tech', 5], ['washing machine', 'washing_machine', 6], ['cooker', 'cooker_repair', 4],
  ['tv', 'tv_tech', 2], ['mount', 'tv_mounting', 3], ['hang the tv', 'tv_mounting', 5], ['cctv', 'cctv', 6], ['camera', 'cctv', 1],
  ['dstv', 'dstv_installer', 6], ['gotv', 'dstv_installer', 6], ['decoder', 'dstv_installer', 4], ['wifi', 'network_tech', 4], ['internet', 'network_tech', 3],
  ['laptop', 'computer_repair', 5], ['computer', 'computer_repair', 4], ['phone screen', 'phone_repair', 6], ['phone', 'phone_repair', 2],
  // Water
  ['leak', 'plumber', 3], ['leaking', 'plumber', 3], ['pipe', 'plumber', 4], ['burst pipe', 'plumber', 6], ['tap', 'plumber', 4], ['toilet', 'plumber', 4],
  ['wc', 'plumber', 3], ['sink', 'plumber', 3], ['shower', 'plumber', 3], ['water heater', 'water_heater', 6], ['heater', 'water_heater', 2],
  ['blocked', 'blocked_drain', 3], ['drain', 'blocked_drain', 3], ['borehole', 'borehole', 6], ['pumping machine', 'pumping_machine', 6], ['pump', 'pumping_machine', 2],
  ['plumber', 'plumber', 6], ['roof is leaking', 'roofer', 6], ['roof', 'roofer', 4],
  // Building & finishing
  ['carpenter', 'carpenter', 6], ['wardrobe', 'carpenter', 4], ['cabinet', 'carpenter', 3], ['door', 'carpenter', 2], ['bed frame', 'carpenter', 4],
  ['furniture', 'furniture_repair', 3], ['chair', 'furniture_repair', 2], ['table', 'furniture_repair', 2], ['assemble', 'furniture_assembly', 4],
  ['paint', 'painter', 4], ['painting', 'painter', 4], ['painter', 'painter', 6], ['tiles', 'tiler', 5], ['tile', 'tiler', 4], ['tiler', 'tiler', 6],
  ['pop', 'pop_ceiling', 4], ['ceiling', 'pop_ceiling', 3], ['weld', 'welder', 5], ['welder', 'welder', 6], ['gate', 'welder', 2],
  ['burglary', 'burglary_proof', 5], ['lock', 'locksmith', 3], ['locked out', 'locksmith', 6], ['key', 'locksmith', 2], ['glass', 'glazier', 3], ['window', 'glazier', 2],
  ['handyman', 'handyman', 6], ['fix small things', 'handyman', 4],
  // Car
  ['car', 'mechanic', 3], ['engine', 'mechanic', 4], ['won t start', 'mechanic', 3], ['mechanic', 'mechanic', 6], ['brake', 'mechanic', 4], ['gear', 'mechanic', 3],
  ['oil change', 'mechanic', 5], ['service my car', 'mechanic', 6], ['tyre', 'vulcanizer', 5], ['tire', 'vulcanizer', 5], ['flat', 'vulcanizer', 3],
  ['puncture', 'vulcanizer', 6], ['vulcanizer', 'vulcanizer', 6], ['car ac', 'auto_ac', 7], ['car battery', 'car_battery', 7], ['battery', 'car_battery', 1],
  ['tow', 'towing', 5], ['towing', 'towing', 6], ['wash my car', 'car_wash', 6], ['detailing', 'car_detailing', 6],
  // Moving & cleaning
  ['move', 'movers', 4], ['moving', 'movers', 5], ['relocate', 'movers', 5], ['relocating', 'movers', 5], ['packing', 'movers', 3], ['movers', 'movers', 6],
  ['clean', 'cleaner', 4], ['cleaning', 'cleaner', 4], ['cleaner', 'cleaner', 6], ['deep clean', 'deep_cleaning', 7], ['fumigate', 'fumigation', 7],
  ['fumigation', 'fumigation', 7], ['cockroach', 'fumigation', 6], ['rats', 'rodent_control', 6], ['termite', 'termite', 7], ['bed bugs', 'bed_bugs', 7],
  ['laundry', 'laundry', 6], ['wash my clothes', 'laundry', 6], ['iron', 'laundry', 2],
  // Beauty, fashion, events
  ['hair', 'hair_stylist', 4], ['braid', 'braider', 5], ['braids', 'braider', 5], ['wig', 'wig_maker', 4], ['barber', 'barber', 6], ['haircut', 'barber', 5],
  ['makeup', 'makeup', 6], ['make up', 'makeup', 6], ['gele', 'gele', 5], ['nails', 'nails', 6], ['lashes', 'lash_brow', 5],
  ['sew', 'tailor', 5], ['tailor', 'tailor', 6], ['agbada', 'tailor', 6], ['aso ebi', 'tailor', 6], ['dress', 'tailor', 3], ['adjust my', 'alterations', 3],
  ['dj', 'dj', 6], ['party', 'event_planner', 2], ['owambe', 'event_planner', 4], ['oblee', 'event_planner', 4], ['mc', 'mc', 4], ['cater', 'caterer', 6], ['food for', 'caterer', 4], ['jollof', 'party_jollof', 5],
  ['photographer', 'photographer', 6], ['pictures', 'photographer', 4], ['photos', 'photographer', 3], ['video coverage', 'videographer', 6], ['decor', 'decorator', 5],
  // Home & care
  ['nanny', 'nanny', 6], ['babysit', 'nanny', 6], ['caregiver', 'caregiver', 6], ['nurse', 'home_nurse', 5], ['tutor', 'tutor', 6], ['lesson', 'tutor', 3],
  ['driver', 'driver', 5], ['security', 'security_guard', 4], ['gateman', 'gateman', 6], ['garden', 'gardener', 5], ['grass', 'lawn_mowing', 4], ['cook', 'chef', 4],
];

const EMERGENCY = ['emergency', 'urgent', 'urgently', 'asap', 'right now', 'immediately', 'sparking', 'fire', 'smoke', 'flood', 'flooding', 'burst', 'locked out', 'stranded', 'everywhere'];
const NOW = ['now', 'today', 'this morning', 'this afternoon', 'this evening', 'tonight', 'quick', 'quickly', 'fast'];

export function normalise(text: string): string {
  return ` ${text.toLowerCase().replace(/[’']/g, ' ').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()} `;
}

function has(t: string, phrase: string): boolean {
  return t.includes(` ${phrase} `) || (phrase.length > 3 && !phrase.includes(' ') && t.includes(` ${phrase}s `));
}

export function detectNeed(text: string): DetectedNeed {
  const t = normalise(text);
  const scores = new Map<string, number>();
  const heardBy = new Map<string, string[]>();
  for (const [phrase, cat, w] of PHRASES) {
    if (!has(t, phrase)) continue;
    scores.set(cat, (scores.get(cat) ?? 0) + w);
    heardBy.set(cat, [...(heardBy.get(cat) ?? []), phrase]);
  }
  // Every trade's name, description and everyday words, so plain descriptions find the right trade too.
  const found = findTrades(text, 4);
  found.forEach((m, i) => {
    // A clear winner on the words gets a little extra, so the customer isn't asked to pick.
    const clear = i === 0 && m.score >= 1.3 * (found[1]?.score ?? 0);
    scores.set(m.categoryId, (scores.get(m.categoryId) ?? 0) + Math.min(6, m.score / 4) + (clear ? 2 : 0));
    if (!heardBy.has(m.categoryId)) heardBy.set(m.categoryId, m.matched.slice(0, 3));
  });
  // A more specific trade beats its general parent when both match (car ac > ac, car battery > battery).
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const emergency = EMERGENCY.some((w) => has(t, w));
  const urgency: Urgency = emergency
    ? 'now'
    : has(t, 'tomorrow')
      ? 'tomorrow'
      : has(t, 'next week')
        ? 'next_week'
        : has(t, 'this week') || has(t, 'weekend')
          ? 'this_week'
          : NOW.some((w) => has(t, w))
            ? 'today'
            : 'today';
  if (!ranked.length) return { categoryId: null, confidence: 0, alternatives: [], urgency, emergency, heard: [] };
  const [top, topScore] = ranked[0];
  const second = ranked[1]?.[1] ?? 0;
  const confidence = Math.min(1, topScore / 6) * (topScore / (topScore + second));
  return {
    categoryId: top,
    confidence: Math.round(confidence * 100) / 100,
    alternatives: ranked.slice(1, 4).map(([c]) => c),
    urgency,
    emergency,
    heard: heardBy.get(top) ?? [],
  };
}

/** Days from today to start looking for a slot (matches the Find-me-someone "When" options). */
export function urgencyDays(u: Urgency): number {
  return u === 'tomorrow' ? 1 : u === 'next_week' ? 7 : u === 'this_week' ? 2 : 0;
}

export function urgencyLabel(u: Urgency, emergency: boolean): string {
  if (emergency) return 'Right now';
  return { now: 'Right now', today: 'Today', tomorrow: 'Tomorrow', this_week: 'This week', next_week: 'Next week' }[u];
}

/** Night jobs: 9pm–6am Lagos time. */
export function isNightHour(d: Date): boolean {
  const h = d.getHours();
  return h >= 21 || h < 6;
}
