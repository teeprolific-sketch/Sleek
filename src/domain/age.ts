import type { Category } from './types';

/**
 * Age rules.
 *
 * - Nobody under 16 can use Sleek. From 16 you can book a job, offer a service, sell or deliver.
 * - Customers aged 16–17 name a parent or guardian who consents (NDPA) and is told by SMS.
 * - Agencies must be run by an adult (company directors must be 18+).
 *
 * Under-18 professionals (16 and 17) get extra protection (Sleek defaults, to be confirmed
 * by Sleek's lawyer against the Child Rights Act 2003, state Child Rights Laws
 * and the Labour Act):
 * - their guarantor must be their parent or legal guardian, who consents on video;
 * - no high-risk trades (electrical, gas, roofing, security, driving, childcare...);
 * - work only between 7am and 7pm;
 * - deliveries by bicycle only (motor vehicles need an adult licence);
 * - payouts can go to the guardian's account.
 */
export const MIN_PRO_AGE = 16;
export const ADULT_AGE = 18;
export const MIN_CUSTOMER_AGE = 16;
export const MINOR_HOURS = { start: 7, end: 19 };
export const GUARDIAN_RELATIONSHIP = 'Parent or legal guardian';

export function ageOn(dateOfBirth: string | undefined, now = Date.now()): number | undefined {
  if (!dateOfBirth) return undefined;
  const d = new Date(dateOfBirth);
  if (Number.isNaN(d.getTime())) return undefined;
  const t = new Date(now);
  let age = t.getUTCFullYear() - d.getUTCFullYear();
  if (t.getUTCMonth() < d.getUTCMonth() || (t.getUTCMonth() === d.getUTCMonth() && t.getUTCDate() < d.getUTCDate())) age--;
  return age;
}

/** True only when the date of birth shows the person is under 18. */
export const isMinor = (u: { dateOfBirth?: string } | undefined, now = Date.now()) => {
  const a = ageOn(u?.dateOfBirth, now);
  return a !== undefined && a < ADULT_AGE;
};

/** Why this person can't open this kind of account, or null. */
export function ageProblem(kind: 'customer' | 'individual' | 'team' | 'agency' | 'seller' | 'rider', dateOfBirth: string | undefined, now = Date.now()): string | null {
  const age = ageOn(dateOfBirth, now);
  if (age === undefined) return 'Enter your date of birth.';
  if (age > 110) return 'Check your date of birth.';
  if (kind === 'customer' && age < MIN_CUSTOMER_AGE) return `You must be at least ${MIN_CUSTOMER_AGE} to use Sleek. Ask a parent or guardian to book for you.`;
  if (kind === 'agency' && age < ADULT_AGE) return 'Agency accounts must be opened by an adult (18 or over). You can join as an individual artisan or a team instead.';
  if (age < MIN_PRO_AGE) return `You must be at least ${MIN_PRO_AGE} to use Sleek.`;
  return null;
}

/** Under-18s can't offer high-risk trades. */
export const tradeAllowedFor = (u: { dateOfBirth?: string } | undefined, cat: Pick<Category, 'risk'>, now = Date.now()) => !(isMinor(u, now) && cat.risk === 'high');

/** Under-18s work only between 7am and 7pm. Hours are local (Africa/Lagos) hours of the window. */
export function minorHoursProblem(start: Date, end: Date): string | null {
  const s = start.getHours() + start.getMinutes() / 60;
  const e = end.getHours() + end.getMinutes() / 60;
  const sameDay = start.toDateString() === end.toDateString();
  if (!sameDay || s < MINOR_HOURS.start || e > MINOR_HOURS.end) return 'Professionals under 18 can only work between 7am and 7pm. Choose a time in that window.';
  return null;
}

/** Under-18s: more time can't take the working day past 7pm. */
export function minorExtensionProblem(oldEnd: Date, newEnd: Date): string | null {
  const e = newEnd.getHours() + newEnd.getMinutes() / 60;
  if (newEnd.toDateString() !== oldEnd.toDateString() || e > MINOR_HOURS.end) return 'Professionals under 18 finish by 7pm. Ask for less time.';
  return null;
}

/** Under-18s: working hours are kept inside 7am–7pm (at least one hour). */
export function clampMinorHours(h: { start: number; end: number }): { start: number; end: number } {
  const start = Math.min(Math.max(MINOR_HOURS.start, h.start), MINOR_HOURS.end - 1);
  return { start, end: Math.min(MINOR_HOURS.end, Math.max(start + 1, h.end)) };
}
