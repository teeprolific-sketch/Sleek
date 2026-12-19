/**
 * In-person "Market Verified" check (Lagos first). A Sleek agent visits the
 * artisan at their own shop, stall or workshop, checks their ID and tools, and
 * watches a quick practical task. No fixed hubs. Passing adds the
 * "Market Verified" badge and a small ranking boost. Optional: online checks are
 * still enough to work on Sleek.
 */
import type { Artisan, MarketCheck } from './types';

/** Agent visits run Monday to Saturday; two visit times a day. */
export const VISIT_DAYS = [1, 2, 3, 4, 5, 6];
export const VISIT_HOURS = [10, 14];

/** Where the agent meets the artisan: their own shop, stall or workshop. */
export function validPlace(place: { name: string; area: string }): string | null {
  if (place.name.trim().length < 3) return 'Add your shop, stall or workshop (for example “Stall 14, Ladipo Market”).';
  if (place.area.trim().length < 2) return 'Add the area.';
  return null;
}

export const MARKET_CHECK_CITIES = ['Lagos'];
export const MARKET_CHECK_MINUTES = 30;
export const RETRY_DAYS = 30;
/** Ranking points for a passed in-person check (identity is worth 12, a verified trade 10). */
export const MARKET_RANK_BOOST = 4;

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

/** Bookable visit times for the next `days` open days (from tomorrow). */
export function checkSlots(from: Date, days = 6): Date[] {
  const out: Date[] = [];
  for (let d = 1; out.length < days * VISIT_HOURS.length && d <= 14; d++) {
    const day = new Date(from);
    day.setDate(day.getDate() + d);
    if (!VISIT_DAYS.includes(day.getDay())) continue;
    for (const h of VISIT_HOURS) {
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
