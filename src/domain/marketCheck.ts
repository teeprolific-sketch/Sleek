/**
 * In-person "Market Verified" check (Lagos first). An artisan books a short
 * session at a Sleek hub inside a major market, shows their ID and tools, and
 * does a quick practical task in front of a Sleek agent. Passing adds the
 * "Market Verified" badge and a small ranking boost. Optional: online checks are
 * still enough to work on Sleek.
 */
import type { Artisan, MarketCheck } from './types';

export interface CheckPoint {
  id: string;
  name: string;
  market: string;
  area: string;
  city: string;
  /** Trades this hub can test (empty = all). */
  trades: string[];
  days: number[]; // 0 = Sunday
  hours: { start: number; end: number };
}

/** Lagos pilot hubs. Locations are placeholders until the leases are signed. */
export const CHECK_POINTS: CheckPoint[] = [
  { id: 'hub_ladipo', name: 'Sleek Hub · Ladipo', market: 'Ladipo Auto Market', area: 'Mushin', city: 'Lagos', trades: [], days: [1, 2, 3, 4, 5, 6], hours: { start: 9, end: 16 } },
  { id: 'hub_computer_village', name: 'Sleek Hub · Computer Village', market: 'Computer Village', area: 'Ikeja', city: 'Lagos', trades: [], days: [1, 2, 3, 4, 5, 6], hours: { start: 9, end: 16 } },
  { id: 'hub_alaba', name: 'Sleek Hub · Alaba', market: 'Alaba International Market', area: 'Ojo', city: 'Lagos', trades: [], days: [1, 2, 3, 4, 5], hours: { start: 10, end: 15 } },
  { id: 'hub_yaba', name: 'Sleek Hub · Yaba', market: 'Tejuosho Market', area: 'Yaba', city: 'Lagos', trades: [], days: [1, 2, 3, 4, 5, 6], hours: { start: 9, end: 16 } },
];

export const MARKET_CHECK_CITIES = ['Lagos'];
export const MARKET_CHECK_MINUTES = 30;
export const RETRY_DAYS = 30;
/** Ranking points for a passed in-person check (identity is worth 12, a verified trade 10). */
export const MARKET_RANK_BOOST = 4;

export function checkPoint(id: string): CheckPoint | undefined {
  return CHECK_POINTS.find((p) => p.id === id);
}

export function marketVerified(a: Pick<Artisan, 'marketCheck'>): boolean {
  return a.marketCheck?.status === 'passed';
}

/** Who can book: identity verified, at least one approved trade, based in a pilot city, not already passed. */
export function marketCheckEligibility(a: Artisan): { ok: boolean; reason?: string } {
  if (marketVerified(a)) return { ok: false, reason: 'You’re already Market Verified.' };
  const c = a.marketCheck;
  if (c?.status === 'failed' && c.checkedAt && Date.now() - new Date(c.checkedAt).getTime() < RETRY_DAYS * 86_400_000) return { ok: false, reason: `You can book another check ${RETRY_DAYS} days after the last one.` };
  if (!MARKET_CHECK_CITIES.includes(a.city)) return { ok: false, reason: `In-person checks are in ${MARKET_CHECK_CITIES.join(', ')} for now. We’ll tell you when your city opens.` };
  if (a.identity.faceMatch !== 'passed') return { ok: false, reason: 'Finish your ID and live face check first.' };
  if (!a.skills.some((s) => s.status === 'approved')) return { ok: false, reason: 'Get at least one trade verified first.' };
  return { ok: true };
}

/** Bookable 30-minute slots for the next `days` days at a hub (from tomorrow). */
export function checkSlots(p: CheckPoint, from: Date, days = 6): Date[] {
  const out: Date[] = [];
  for (let d = 1; out.length < days * 2 && d <= 14; d++) {
    const day = new Date(from);
    day.setDate(day.getDate() + d);
    if (!p.days.includes(day.getDay())) continue;
    for (const h of [p.hours.start + 1, p.hours.end - 3]) {
      const s = new Date(day);
      s.setHours(h, 0, 0, 0);
      out.push(s);
    }
  }
  return out;
}

export function marketCheckLabel(c: MarketCheck | undefined): string {
  if (!c) return 'Not booked';
  return { booked: 'Booked', passed: 'Market Verified', failed: 'Not passed', missed: 'Missed' }[c.status];
}
