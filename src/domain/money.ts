/**
 * Sleek money rules (Master Build Prompt v2, Section 1a).
 *
 * - Sleek earns one thing: a commission on every transaction line (default 20%).
 *   The rest goes to the professional who did the work.
 * - Tips are the one exception: Sleek takes nothing from a tip (founder decision D11).
 * - Sleek sets no prices or fees. Professionals set every fee; Sleek only splits it.
 * - The guarantee reserve is funded from Sleek's share, never from the professional's.
 * - Amounts are integer kobo with a currency code. Rates are basis points (2000 = 20%).
 * - Commission is rounded DOWN to the kobo, so the professional is never short-changed
 *   and gross = sleekCommission + artisanShare, always.
 */

export type Currency = 'NGN';
export type Kobo = number;

export const KOBO_PER_NAIRA = 100;
/** Default Sleek commission: 20%. The live value comes from config (`commission_bps`). */
export const DEFAULT_COMMISSION_BPS = 2000;
/** Default guarantee reserve: 20% of Sleek's commission (`guarantee_reserve_bps`). */
export const DEFAULT_RESERVE_BPS = 2000;
const BPS = 10_000;

/** Every kind of money that moves through Sleek. */
export const LINE_TYPES = [
  'booking_fee',
  'inspection_fee',
  'consultation_fee',
  'job',
  'milestone',
  'emergency_surcharge',
  'cancellation_fee',
  'top_up',
  'delivery_fee',
  'product',
  'rental',
  'tip',
] as const;
export type LineType = (typeof LINE_TYPES)[number];

/** Lines Sleek takes nothing from. */
export const COMMISSION_FREE: ReadonlySet<LineType> = new Set<LineType>(['tip']);

export const LINE_LABEL: Record<LineType, string> = {
  booking_fee: 'Booking fee',
  inspection_fee: 'Inspection fee',
  consultation_fee: 'Consultation fee',
  job: 'Job payment',
  milestone: 'Milestone payment',
  emergency_surcharge: 'Emergency surcharge',
  cancellation_fee: 'Cancellation fee',
  top_up: 'Price change top-up',
  delivery_fee: 'Delivery fee',
  product: 'Product sale',
  rental: 'Rental',
  tip: 'Tip',
};

export class MoneyError extends Error {}

export function isKobo(n: number): boolean {
  return Number.isSafeInteger(n) && n >= 0;
}

export function toKobo(naira: number): Kobo {
  if (!Number.isFinite(naira) || naira < 0) throw new MoneyError('Amount must be zero or more.');
  return Math.round(naira * KOBO_PER_NAIRA);
}

export function toNaira(kobo: Kobo): number {
  return kobo / KOBO_PER_NAIRA;
}

export function validateRateBps(bps: number): string | null {
  return Number.isInteger(bps) && bps >= 0 && bps <= BPS ? null : 'The rate must be a whole number of basis points between 0 and 10,000.';
}

export interface LineSplit {
  lineType: LineType;
  currency: Currency;
  gross: Kobo;
  sleekCommission: Kobo;
  artisanShare: Kobo;
  /** Part of Sleek's commission set aside for the guarantee reserve. */
  reserve: Kobo;
  rateBps: number;
}

/** Split one transaction line. Server-side, `rateBps` always comes from config, never from the client. */
export function splitLine(lineType: LineType, gross: Kobo, rateBps = DEFAULT_COMMISSION_BPS, reserveBps = DEFAULT_RESERVE_BPS, currency: Currency = 'NGN'): LineSplit {
  if (!isKobo(gross)) throw new MoneyError('Amounts are whole kobo.');
  const rateErr = validateRateBps(rateBps) ?? validateRateBps(reserveBps);
  if (rateErr) throw new MoneyError(rateErr);
  const rate = COMMISSION_FREE.has(lineType) ? 0 : rateBps;
  const sleekCommission = Math.floor((gross * rate) / BPS);
  const reserve = Math.floor((sleekCommission * reserveBps) / BPS);
  return { lineType, currency, gross, sleekCommission, artisanShare: gross - sleekCommission, reserve, rateBps: rate };
}

/** Naira convenience wrapper for the app, which still keeps job documents in naira. */
export function splitNaira(lineType: LineType, grossNaira: number, rate = DEFAULT_COMMISSION_BPS / BPS): { commission: number; toArtisan: number } {
  const s = splitLine(lineType, toKobo(grossNaira), Math.round(rate * BPS));
  return { commission: toNaira(s.sleekCommission), toArtisan: toNaira(s.artisanShare) };
}

/**
 * Crew jobs (12.34): split the professionals' share between members by the lead's agreed shares.
 * Largest-remainder rounding, so the parts always add up to the whole share.
 */
export function crewSplit(artisanShare: Kobo, shares: { userId: string; weight: number }[]): { userId: string; amount: Kobo }[] {
  if (!isKobo(artisanShare)) throw new MoneyError('Amounts are whole kobo.');
  if (!shares.length) throw new MoneyError('A crew needs at least one member.');
  if (shares.some((s) => !(s.weight > 0) || !Number.isFinite(s.weight))) throw new MoneyError('Every crew share must be more than zero.');
  const total = shares.reduce((t, s) => t + s.weight, 0);
  const raw = shares.map((s, i) => ({ i, userId: s.userId, exact: (artisanShare * s.weight) / total }));
  const out = raw.map((r) => ({ i: r.i, userId: r.userId, amount: Math.floor(r.exact), frac: r.exact - Math.floor(r.exact) }));
  let left = artisanShare - out.reduce((t, o) => t + o.amount, 0);
  for (const o of [...out].sort((a, b) => b.frac - a.frac || a.i - b.i)) {
    if (left <= 0) break;
    o.amount += 1;
    left -= 1;
  }
  return out.sort((a, b) => a.i - b.i).map(({ userId, amount }) => ({ userId, amount }));
}

/** Revenue = Sleek's commission only. GMV is reported next to it, never added to it. */
export function revenueByType(lines: Pick<LineSplit, 'lineType' | 'gross' | 'sleekCommission'>[]): { byType: Partial<Record<LineType, { gross: Kobo; revenue: Kobo; count: number }>>; gmv: Kobo; revenue: Kobo } {
  const byType: Partial<Record<LineType, { gross: Kobo; revenue: Kobo; count: number }>> = {};
  let gmv = 0;
  let revenue = 0;
  for (const l of lines) {
    const r = (byType[l.lineType] ??= { gross: 0, revenue: 0, count: 0 });
    r.gross += l.gross;
    r.revenue += l.sleekCommission;
    r.count += 1;
    gmv += l.gross;
    revenue += l.sleekCommission;
  }
  return { byType, gmv, revenue };
}

/**
 * Fraud check, not a price rule: Sleek sets no minimum or maximum price.
 * Very large amounts are still allowed, but go to a human for a quick look.
 */
export const DEFAULT_FRAUD_REVIEW_NAIRA = 20_000_000;
export function needsFraudReview(amountNaira: number, thresholdNaira = DEFAULT_FRAUD_REVIEW_NAIRA): boolean {
  return amountNaira >= thresholdNaira;
}

/** Feature flags (D17: everything on at launch, chat voice notes off until speech-to-text is chosen). */
export const DEFAULT_FLAGS = {
  sleek_services: true,
  rider_delivery: true,
  agencies: true,
  ugent: true,
  chat_voice_notes: false,
} as const;
export type FlagKey = keyof typeof DEFAULT_FLAGS;
