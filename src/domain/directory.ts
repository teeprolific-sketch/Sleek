import { categoryName } from '../data/categories';
import { bestTrade } from './tradeSearch';
import { canWork } from './activation';
import { approvedTradesOf } from './starter';
import { displayRating } from './trust';
import type { Artisan, Job } from './types';

/** Trades a provider shows and can be booked for: only ones the Sleek team approved. */
export const approvedTrades = (a: Artisan): string[] => approvedTradesOf(a);

/** Who shows in the "All artisans" list: can take work now (verified, or before their first transaction), with an approved trade. Best first. */
export function listedProviders(all: Artisan[], jobs: Job[] = []): Artisan[] {
  return all
    .filter((a) => !a.suspended && canWork(a, jobs) && approvedTrades(a).length > 0)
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
