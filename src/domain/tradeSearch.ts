/**
 * Find trades from plain words: "someone that does repairing of TVs" → TV &
 * Electronics Repair. Matches the trade name, its everyday keywords and its
 * description, with rarer words counting more (so "TV" beats "repair").
 * Runs offline on the phone; used by search, All services and Go Live.
 */
import { TRADE_FAMILIES } from '../data/tradeFamilies';
import { CATEGORIES } from '../data/categories';
import { tradeInfo } from '../data/tradeInfo';

const STOP = new Set(
  'a an the of for to and or in on at by with from my our your me i we you he she it they is are am be been was were do does did doing done can could would will shall should may might must need needs want wants looking look find get someone somebody anyone person people guy man woman lady pro pros professional professionals expert that who which what where when how this these those there here please help some any one thing things kind sort type very just also good best near nearby around me dey wey na abeg o oh'.split(' '),
);

/** Very small stemmer: repairing/repairs/repaired → repair, tvs → tv, batteries → battery. */
export function stem(w: string): string {
  let s = w;
  if (s.length > 4 && s.endsWith('ies')) s = `${s.slice(0, -3)}y`;
  else if (s.length > 5 && s.endsWith('ing')) s = s.slice(0, -3);
  else if (s.length > 4 && s.endsWith('ed')) s = s.slice(0, -2);
  else if (s.length > 4 && /(ches|shes|xes|sses)$/.test(s)) s = s.slice(0, -2);
  else if (s.length > 2 && s.endsWith('s') && !s.endsWith('ss')) s = s.slice(0, -1);
  if (s.length > 5 && s.endsWith('er')) s = s.slice(0, -2);
  if (s.length > 3 && s.endsWith('e')) s = s.slice(0, -1);
  return s;
}

export function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter((w) => w && !STOP.has(w))
    .map(stem)
    .filter(Boolean);
}

interface Entry {
  id: string;
  name: Set<string>;
  keys: Set<string>;
  phrases: string[][];
  desc: Set<string>;
}

let INDEX: { entries: Entry[]; idf: Map<string, number>; key: string } | null = null;

function index() {
  // Rebuilt when Sleek approves a new trade (the list grows at runtime).
  const key = `${CATEGORIES.length}:${CATEGORIES[CATEGORIES.length - 1]?.name}`;
  if (INDEX && INDEX.key === key) return INDEX;
  const entries: Entry[] = CATEGORIES.map((c) => {
    const info = tradeInfo(c.id);
    const kw = info?.keywords ?? [];
    return {
      id: c.id,
      name: new Set(words(c.name)),
      keys: new Set(kw.flatMap(words)),
      phrases: kw.map(words).filter((p) => p.length > 1),
      desc: new Set(words(info?.description ?? '')),
    };
  });
  const df = new Map<string, number>();
  for (const e of entries) for (const w of new Set([...e.name, ...e.keys, ...e.desc])) df.set(w, (df.get(w) ?? 0) + 1);
  const idf = new Map<string, number>();
  for (const [w, n] of df) idf.set(w, Math.log(1 + entries.length / n));
  INDEX = { entries, idf, key };
  return INDEX;
}

export interface TradeMatch {
  categoryId: string;
  score: number;
  /** The words that matched (for "We heard: tv, repair"). */
  matched: string[];
}

/** Trades that fit the words, best first. */
export function findTrades(query: string, limit = 8): TradeMatch[] {
  const q = words(query);
  if (!q.length) return [];
  const { entries, idf } = index();
  const qset = new Set(q);
  const joined = ` ${q.join(' ')} `;
  const out: TradeMatch[] = [];
  for (const e of entries) {
    let score = 0;
    const matched: string[] = [];
    for (const w of qset) {
      const rare = idf.get(w) ?? 0;
      let hit = 0;
      if (e.name.has(w)) hit = 3;
      else if (e.keys.has(w)) hit = 2.5;
      else if (e.desc.has(w)) hit = 1;
      else if (w.length >= 4) {
        // Start of a longer word: "elect" → electrician, "plumb" → plumber.
        for (const n of e.name) if (n.startsWith(w) || (n.length >= 4 && w.startsWith(n))) hit = Math.max(hit, 2);
      }
      if (hit) {
        score += hit * (rare || 1);
        matched.push(w);
      }
    }
    for (const p of e.phrases) if (joined.includes(` ${p.join(' ')} `)) score += 2 * p.length;
    if (score > 0) out.push({ categoryId: e.id, score: Math.round(score * 100) / 100, matched });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** The single best trade for some words, or undefined when nothing fits. */
export function bestTrade(query: string): string | undefined {
  return findTrades(query, 1)[0]?.categoryId;
}

/**
 * The closest trades to one someone already does, for "Can you also do these?".
 * Hand-picked families come first (rodent control → fumigation, bed bugs,
 * termites), ranked by how many families they share and how alike the trades
 * read. A trade in no family gets only strong word matches from its own group.
 * Never padded with loose fits: some trades get fewer than `limit`.
 */
export function relatedTrades(categoryId: string, limit = 15): string[] {
  const { entries, idf } = index();
  const src = entries.find((e) => e.id === categoryId);
  if (!src) return [];
  const groupOf = (id: string) => CATEGORIES.find((c) => c.id === id)?.group;
  const group = groupOf(categoryId);
  const mine = new Map<string, number>();
  const add = (set: Set<string>, w: number) => set.forEach((x) => !GENERIC.has(x) && mine.set(x, Math.max(mine.get(x) ?? 0, w)));
  add(src.desc, 1);
  add(src.keys, 2);
  add(src.name, 3);
  const words = new Map<string, number>();
  for (const e of entries) {
    if (e.id === categoryId) continue;
    let score = 0;
    for (const [w, weight] of mine) {
      const theirs = e.name.has(w) ? 3 : e.keys.has(w) ? 2 : e.desc.has(w) ? 1 : 0;
      // Rare shared words ("rodent", "drain") matter far more than common ones.
      if (theirs) score += Math.min(weight, theirs) * (idf.get(w) ?? 1) ** 2;
    }
    words.set(e.id, score);
  }
  const top = Math.max(0, ...words.values()) || 1;
  const family = new Map<string, number>();
  for (const f of TRADE_FAMILIES) {
    if (!f.includes(categoryId)) continue;
    // Its own family (where it is listed first) counts most.
    const w = f[0] === categoryId ? 3 : 1;
    for (const id of f) if (id !== categoryId && CATEGORIES.some((c) => c.id === id)) family.set(id, (family.get(id) ?? 0) + w);
  }
  if (family.size)
    return [...family.entries()]
      .map(([id, f]) => ({ id, score: f + (words.get(id) ?? 0) / top }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((x) => x.id);
  return [...words.entries()]
    .filter(([id, sc]) => groupOf(id) === group && sc > 0 && sc >= top * 0.35)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);
}

/** Words too general to say two trades are alike. */
const GENERIC = new Set(['control', 'design', 'designer', 'engineer', 'home', 'house', 'office', 'service', 'specialist', 'install', 'installer', 'installation', 'technician', 'agent', 'class', 'training', 'work', 'job', 'help', 'expert', 'pro', 'professional', 'get', 'gets', 'make', 'makes', 'fix', 'fixes', 'new', 'all', 'any'].map(stem));

/** Suggestions for everything someone already offers, minus what they have: each trade's closest ones first, taken in turn. */
export function relatedToAll(have: string[], limit = 15): string[] {
  const lists = have.map((id) => relatedTrades(id, limit).filter((x) => !have.includes(x)));
  const out: string[] = [];
  for (let i = 0; out.length < limit && lists.some((l) => i < l.length); i++) for (const l of lists) if (l[i] && !out.includes(l[i]) && out.length < limit) out.push(l[i]);
  return out;
}
