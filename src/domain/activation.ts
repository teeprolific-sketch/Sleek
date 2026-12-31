import { guarantorStage, guarantorVerified } from './guarantor';
import { idSummary } from './idDocuments';
import { bookableTrades, offersTrade, proGate } from './starter';
import type { Artisan, Courier, Customer, Job, Seller, SkillVerification } from './types';

/**
 * Two gates.
 *
 * 1. Account opens: every onboarding check is done or submitted (contact,
 *    identity, guarantor phase 1, business details where needed, skill videos
 *    recorded). The person can then use their dashboard, set fees, add
 *    products, and so on.
 *
 * 2. Ready for work: the account is visible to customers and can receive jobs
 *    (or sell, or deliver) only when the guarantor's live check is verified by
 *    the Sleek team and, for artisans, at least one skill video is approved by
 *    the Sleek team. Both are reviewed within 24 hours.
 */
export interface Step {
  key: 'contact' | 'face' | 'trades' | 'identity' | 'guarantor' | 'guarantor_live' | 'business' | 'skills' | 'policies' | 'vehicle';
  label: string;
  done: boolean;
  optional?: boolean;
  /** Not needed to open the account. Artisans: needed after their first transaction. Others: before any work. */
  beforeJobs?: boolean;
  note?: string;
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const idLabel = (u: { identity?: { idType?: string } }) => (u.identity?.idType ? `${cap(idSummary(u.identity.idType))}, liveness and face match` : 'ID check, liveness and face match');

const guarantorSteps = (g: Artisan['guarantor']): Step[] => [
  { key: 'guarantor', label: 'Guarantor confirmed by SMS code', done: g?.status === 'confirmed' },
  { key: 'guarantor_live', label: 'Guarantor live check (video + ID) verified by Sleek', done: guarantorVerified(g), beforeJobs: true, note: g?.status === 'confirmed' ? guarantorStage(g).label : undefined },
];

const reviewing = (k: SkillVerification) => k.status === 'in_review' || k.status === 'submitted';

/**
 * Artisans, teams and agencies start with a live face check, the trades they
 * offer and proof of work approved by the Sleek team: that opens the account
 * for one transaction (a first job or a first listing, see starter.ts). The ID,
 * guarantor and team/CAC details are due after that, before anything new.
 */
export function artisanSteps(a: Artisan): Step[] {
  const all = [...a.skills, ...a.workers.filter((w) => w.identity.liveness === 'passed').flatMap((w) => w.skills)];
  const approved = all.some((k) => k.status === 'approved');
  const submitted = approved || all.some(reviewing);
  const steps: Step[] = [
    { key: 'contact', label: 'Phone and email confirmed', done: a.phoneVerified !== false && a.emailVerified !== false && !!a.email },
    { key: 'face', label: 'Live face check', done: a.identity.liveness === 'passed' },
    { key: 'trades', label: 'Trades you offer chosen', done: a.skills.some((k) => k.status !== 'rejected') },
  ];
  const team = a.accountType !== 'individual';
  steps.push({ key: 'skills', label: team ? 'Proof of work sent (video or live, face showing)' : 'Proof of your work sent (video or live, face showing)', done: submitted, note: !approved && submitted ? 'Sleek team reviewing (within 24 hours)' : undefined });
  steps.push({ key: 'skills', label: 'Proof of work approved by the Sleek team', done: approved });
  steps.push(
    { key: 'identity', label: a.identity.idType ? `${cap(idSummary(a.identity.idType))}, matched to your face` : 'ID check, matched to your face', done: a.identity.nin === 'passed' && a.identity.faceMatch === 'passed', beforeJobs: true },
    ...guarantorSteps(a.guarantor).map((st) => ({ ...st, beforeJobs: true })),
  );
  if (a.accountType === 'agency') steps.push({ key: 'business', label: 'CAC business registration', done: !!a.business?.completedOnboarding, beforeJobs: true, note: a.business?.cacPending ? 'Not registered yet: flagged for review' : undefined });
  if (a.accountType === 'team') steps.push({ key: 'business', label: 'Team details (CAC not needed)', done: !!a.business?.completedOnboarding, beforeJobs: true });
  return steps;
}

export function sellerSteps(x: Seller): Step[] {
  return [
    { key: 'contact', label: 'Phone and email confirmed', done: x.phoneVerified !== false && x.emailVerified !== false && !!x.email },
    { key: 'face', label: 'Live face check', done: x.identity.liveness === 'passed' },
    { key: 'identity', label: idLabel(x), done: x.identity.faceMatch === 'passed' },
    ...guarantorSteps(x.guarantor),
    // Sellers don't need a registered business (CAC is optional, like teams).
  ];
}

export function courierSteps(x: Courier): Step[] {
  return [
    { key: 'contact', label: 'Phone and email confirmed', done: x.phoneVerified !== false && x.emailVerified !== false && !!x.email },
    { key: 'face', label: 'Live face check', done: x.identity.liveness === 'passed' },
    { key: 'identity', label: idLabel(x), done: x.identity.faceMatch === 'passed' },
    ...guarantorSteps(x.guarantor),
    { key: 'vehicle', label: 'Vehicle, plate and driver’s licence', done: !!x.vehicle },
  ];
}

/** Customers: phone and a live face check when they join. No ID card. */
export function customerSteps(c: Customer): Step[] {
  return [
    { key: 'contact', label: 'Phone number confirmed', done: c.phoneVerified !== false },
    { key: 'face', label: 'Live face check', done: c.identity?.liveness === 'passed', beforeJobs: true },
  ];
}

/** Everything needed to OPEN the account (steps marked beforeJobs can still be pending). */
export const allDone = (steps: Step[]) => steps.every((s) => s.done || s.optional || s.beforeJobs);

/** Seeded and older accounts that were already verified count as active. */
export function isActive(u: Artisan | Seller | Customer | Courier): boolean {
  if (u.role === 'customer') return allDone(customerSteps(u));
  return !!u.activatedAt;
}

/**
 * Why this professional can't receive work yet (empty = ready). Accounts
 * without a phase-2 record (seeded before live checks existed) count as
 * verified only if their guarantor was confirmed and marked verified.
 */
export function workBlockers(u: Artisan | Seller | Courier): string[] {
  const out: string[] = [];
  if (u.suspended) out.push('Account suspended');
  if (!u.activatedAt) out.push('Finish verification');
  if (!guarantorVerified(u.guarantor)) out.push(`Guarantor: ${guarantorStage(u.guarantor).label.toLowerCase()}`);
  if (u.identity.postReview === 'revoked') out.push('Identity verification revoked');
  if (u.role === 'artisan' && (u.identity.nin !== 'passed' || u.identity.faceMatch !== 'passed')) out.push('ID check');
  if (u.role === 'artisan' && u.accountType !== 'individual' && !u.business?.completedOnboarding) out.push(u.accountType === 'agency' ? 'Business registration (CAC)' : 'Team details');
  if (u.role === 'artisan') {
    const all = [...u.skills, ...u.workers.flatMap((w) => w.skills)];
    if (!all.some((k) => k.status === 'approved')) out.push(all.some(reviewing) ? 'Skill video in review (within 24 hours)' : 'No approved skill yet');
  }
  return out;
}

/** Fully verified (the Sleek Verified badge). Before this, an artisan can do one transaction: see proGateOf. */
export const readyForWork = (u: Artisan | Seller | Courier) => workBlockers(u).length === 0;

/** Where an artisan stands, the first transaction included. Use this to decide if they can be booked. */
export const proGateOf = (a: Artisan, jobs: Job[]) => proGate(a, jobs, readyForWork(a));
/** Can be booked, take a new job or list now (fully verified, or before their first transaction). */
export const canWork = (a: Artisan, jobs: Job[]) => proGateOf(a, jobs).canWork;

/** Shown to customers and bookable now, for this trade if given (approved trades only). */
export function takesWork(a: Artisan, jobs: Job[], categoryId?: string): boolean {
  const g = proGateOf(a, jobs);
  if (!g.canWork) return false;
  return categoryId ? offersTrade(a, categoryId, g) : bookableTrades(a, g).length > 0;
}
