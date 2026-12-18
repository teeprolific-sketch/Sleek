import type { MaterialLine, ServiceItem } from './types';

/**
 * Sleek AI's materials matcher: for each line of an artisan's materials list it
 * finds the matching Sleek Services products and picks the CHEAPEST one in
 * stock. (Production: an AI model does the matching; this keyword matcher is
 * the offline fallback and the demo.)
 */
export interface MaterialMatch {
  line: string;
  qty: number;
  item?: ServiceItem;
  /** How many listings matched (the cheapest is chosen). */
  options: number;
}

const STOP = new Set(['and', 'the', 'for', 'with', 'of', 'a', 'an', 'x', 'pcs', 'pc', 'piece', 'pieces', 'set', 'new']);
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
const stem = (w: string) => w.replace(/s$/, '');

export function matchScore(text: string, it: ServiceItem): number {
  const hay = new Set(words(`${it.name} ${it.group} ${it.description}`).map(stem));
  const name = new Set(words(it.name).map(stem));
  let score = 0;
  for (const w of words(text)) {
    const s = stem(w);
    if (name.has(s)) score += 3;
    else if (hay.has(s)) score += 1;
  }
  return score;
}

/** Parses "2 brake pads" / "2 x brake pads" into qty + text. */
export function parseLine(raw: string): { qty: number; text: string } {
  const m = raw.trim().match(/^(\d+)\s*[x×]?\s+(.*)$/i);
  return { qty: m ? Math.max(1, Number(m[1])) : 1, text: m ? m[2] : raw.trim() };
}

/** Best match for one line: among the listings that match well, the cheapest one in stock. */
export function cheapestMatch(text: string, qty: number, items: ServiceItem[]): MaterialMatch {
  const scored = items.filter((it) => it.kind === 'product' && it.status !== 'unlisted' && it.stock >= 1).map((it) => ({ it, score: matchScore(text, it) }));
  const top = Math.max(0, ...scored.map((x) => x.score));
  if (top < 2) return { line: text, qty, options: 0 };
  // Anything close to the best match counts as the same product; then price decides.
  const good = scored.filter((x) => x.score >= Math.max(2, top - 1));
  good.sort((a, b) => a.it.price - b.it.price);
  return { line: text, qty, item: good[0].it, options: good.length };
}

export function matchMaterials(lines: MaterialLine[], items: ServiceItem[]): MaterialMatch[] {
  return lines.map((l) => cheapestMatch(l.name, Math.max(1, l.qty), items));
}

export function matchText(raw: string, items: ServiceItem[]): MaterialMatch {
  const { qty, text } = parseLine(raw);
  return cheapestMatch(text, qty, items);
}

export function matchedTotal(matches: MaterialMatch[]): number {
  return matches.reduce((s, m) => s + (m.item ? m.item.price * m.qty : 0), 0);
}
