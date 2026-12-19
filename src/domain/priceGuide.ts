import { cityInfo } from '../data/locations';
import type { Artisan, Category, Job } from './types';

/**
 * Typical prices by trade and place, so both sides start a negotiation from
 * the same facts. Built from what verified artisans list as their starting
 * price and from prices agreed on completed Sleek jobs. The closest place with
 * enough data is used: the same area, then the city, then the state, then
 * all of Nigeria. With too little data it falls back to a rough guide by job
 * size, and says so.
 */
export interface PriceRange {
  low: number;
  typical: number;
  high: number;
  /** How many prices it's based on (0 for a rough guide). */
  sample: number;
  scope: 'area' | 'city' | 'state' | 'nigeria' | 'rough';
  place: string;
}

export const MIN_SAMPLE = 3;

/** Rough guide by job size when there isn't enough data yet. */
const ROUGH: Record<Category['defaultSize'], [number, number, number]> = {
  short: [5_000, 10_000, 20_000],
  normal: [15_000, 30_000, 60_000],
  large: [60_000, 150_000, 350_000],
};

const roundTo = (n: number) => (n >= 100_000 ? Math.round(n / 5_000) * 5_000 : n >= 10_000 ? Math.round(n / 1_000) * 1_000 : Math.round(n / 500) * 500);

function quantile(sorted: number[], q: number): number {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function priceRange(artisans: Artisan[], jobs: Job[], cat: Pick<Category, 'id' | 'defaultSize'>, place: { area?: string; city: string }): PriceRange {
  const state = cityInfo(place.city)?.state;
  type Pt = { amount: number; area: string; city: string };
  const pts: Pt[] = [];
  for (const a of artisans) {
    if (a.suspended) continue;
    const p = a.startingPrices[cat.id];
    if (p && p > 0) pts.push({ amount: p, area: a.area, city: a.city });
  }
  const byId = new Map(artisans.map((a) => [a.id, a]));
  for (const j of jobs) {
    const amount = j.pricePool?.locked?.amount;
    if (j.categoryId !== cat.id || !amount || (j.status !== 'completed' && j.status !== 'resolved')) continue;
    const a = byId.get(j.artisanId);
    if (a) pts.push({ amount, area: a.area, city: a.city });
  }
  const tiers: { scope: PriceRange['scope']; place: string; pick: (p: Pt) => boolean }[] = [
    ...(place.area ? [{ scope: 'area' as const, place: `${place.area}, ${place.city}`, pick: (p: Pt) => p.city === place.city && p.area === place.area }] : []),
    { scope: 'city', place: place.city, pick: (p) => p.city === place.city },
    ...(state ? [{ scope: 'state' as const, place: `${state === 'FCT' ? 'the FCT' : `${state} State`}`, pick: (p: Pt) => cityInfo(p.city)?.state === state }] : []),
    { scope: 'nigeria', place: 'Nigeria', pick: () => true },
  ];
  for (const t of tiers) {
    const xs = pts.filter(t.pick).map((p) => p.amount).sort((a, b) => a - b);
    if (xs.length >= MIN_SAMPLE) {
      const low = roundTo(quantile(xs, 0.2));
      const high = roundTo(Math.max(quantile(xs, 0.8), low));
      return { low, typical: roundTo(quantile(xs, 0.5)), high, sample: xs.length, scope: t.scope, place: t.place };
    }
  }
  const [low, typical, high] = ROUGH[cat.defaultSize];
  return { low, typical, high, sample: 0, scope: 'rough', place: place.city };
}

/** A gentle note when an offer is well outside the usual range (never blocks it). */
export function offerNote(r: PriceRange, amount: number): { tone: 'info' | 'warning'; text: string } | null {
  if (!amount || r.scope === 'rough') return null;
  if (amount > r.high * 1.5) return { tone: 'warning', text: 'This is well above what most people pay. That can be fair for a bigger job: agree what’s included before you accept.' };
  if (amount < r.low * 0.5) return { tone: 'warning', text: 'This is well below what most people pay. Check that materials and the full job are included.' };
  if (amount > r.high) return { tone: 'info', text: 'A bit above the usual range.' };
  if (amount < r.low) return { tone: 'info', text: 'A bit below the usual range.' };
  return null;
}

/**
 * Sleek price check: protects the customer when an artisan, team or agency
 * asks for much more than the usual price. Shown to both sides in the chat
 * (the customer sees the usual range; the artisan sees that the customer was
 * shown it). It never blocks the offer: a bigger job can cost more.
 */
export interface PriceCheck {
  amount: number;
  low: number;
  high: number;
  typical: number;
  place: string;
  /** How far above the usual top price, in percent. */
  overPct: number;
  level: 'above' | 'well_above';
}

export function priceCheck(r: PriceRange, amount: number): PriceCheck | null {
  if (!amount || !Number.isFinite(amount)) return null;
  // With little data the range is only a rough guide, so only flag big jumps.
  const limit = r.scope === 'rough' ? r.high * 1.5 : r.high * 1.1;
  if (amount <= limit) return null;
  const overPct = Math.round(((amount - r.high) / r.high) * 100);
  return { amount, low: r.low, high: r.high, typical: r.typical, place: r.place, overPct, level: amount > r.high * 1.5 ? 'well_above' : 'above' };
}

/**
 * Naira amounts written in a chat message: "₦150,000", "N150k", "150k",
 * "150,000 naira", "1.2m". Small numbers (under ₦1,000) are ignored, so times,
 * quantities and days don't count.
 */
export function amountsIn(text: string): number[] {
  const out: number[] = [];
  const re = /(₦|\bngn\s?|\bn(?=\d))?\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s?(k|m|thousand|million|naira)?\b/gi;
  for (const m of text.matchAll(re)) {
    const [, cur, num, unit] = m;
    if (!cur && !unit) continue;
    let n = Number(num.replace(/,/g, ''));
    const u = (unit ?? '').toLowerCase();
    if (u === 'k' || u === 'thousand') n *= 1_000;
    if (u === 'm' || u === 'million') n *= 1_000_000;
    if (n >= 1_000 && Number.isFinite(n)) out.push(Math.round(n));
  }
  return out;
}
