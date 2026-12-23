import { categoryName } from '../data/categories';
import { bestTrade } from './tradeSearch';
import { displayRating, identityVerified } from './trust';
import type { Artisan } from './types';

/** Approved trades of a provider, in the order they were added. */
export const approvedTrades = (a: Artisan): string[] => a.skills.filter((s) => s.status === 'approved').map((s) => s.categoryId);

/** Who shows in the "All artisans" list: verified, not suspended, at least one approved skill. Best first. */
export function listedProviders(all: Artisan[]): Artisan[] {
  return all
    .filter((a) => !a.suspended && identityVerified(a.identity) && approvedTrades(a).length > 0)
    .sort((x, y) => displayRating(y) * Math.log(2 + y.stats.completedJobs) - displayRating(x) * Math.log(2 + x.stats.completedJobs));
}

/** Free text matches a name, a trade, an area or a plain description ("someone to cook for my party"). */
export function matchesQuery(a: Artisan, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  const trades = approvedTrades(a);
  const hay = `${a.businessName ?? ''} ${a.name} ${a.area} ${a.city} ${trades.map(categoryName).join(' ')}`.toLowerCase();
  if (hay.includes(t)) return true;
  const best = t.length >= 3 ? bestTrade(t) : undefined;
  return !!best && trades.includes(best);
}
