import { guarantorStage, guarantorVerified } from './guarantor';
import { idSummary } from './idDocuments';
import type { Artisan, Courier, Customer, Seller, SkillVerification } from './types';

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
  key: 'contact' | 'identity' | 'guarantor' | 'guarantor_live' | 'business' | 'skills' | 'policies' | 'vehicle';
  label: string;
  done: boolean;
  optional?: boolean;
  /** Not needed to open the account, but needed before any job. */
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

export function artisanSteps(a: Artisan): Step[] {
  const all = [...a.skills, ...a.workers.filter((w) => w.identity.faceMatch === 'passed').flatMap((w) => w.skills)];
  const approved = all.some((k) => k.status === 'approved');
  const submitted = approved || all.some(reviewing);
  const steps: Step[] = [
    { key: 'contact', label: 'Phone and email confirmed', done: a.phoneVerified !== false && a.emailVerified !== false && !!a.email },
    { key: 'identity', label: idLabel(a), done: a.identity.faceMatch === 'passed' },
    ...guarantorSteps(a.guarantor),
  ];
  if (a.accountType === 'agency') steps.push({ key: 'business', label: 'CAC business registration', done: !!a.business?.completedOnboarding, note: a.business?.cacPending ? 'Not registered yet: flagged for review' : undefined });
  if (a.accountType === 'team') steps.push({ key: 'business', label: 'Team details (CAC not needed)', done: !!a.business?.completedOnboarding });
  const team = a.accountType !== 'individual';
  steps.push({ key: 'skills', label: team ? 'Verified workers with live skill videos sent for review' : 'Live skill video recorded and sent for review', done: submitted, note: !approved && submitted ? 'Sleek team reviewing (within 24 hours)' : undefined });
  steps.push({ key: 'skills', label: 'At least one skill approved by the Sleek team', done: approved, beforeJobs: true });
  return steps;
}

export function sellerSteps(x: Seller): Step[] {
  return [
    { key: 'contact', label: 'Phone and email confirmed', done: x.phoneVerified !== false && x.emailVerified !== false && !!x.email },
    { key: 'identity', label: idLabel(x), done: x.identity.faceMatch === 'passed' },
    ...guarantorSteps(x.guarantor),
    // Sellers don't need a registered business (CAC is optional, like teams).
  ];
}

export function courierSteps(x: Courier): Step[] {
  return [
    { key: 'contact', label: 'Phone and email confirmed', done: x.phoneVerified !== false && x.emailVerified !== false && !!x.email },
    { key: 'identity', label: idLabel(x), done: x.identity.faceMatch === 'passed' },
    ...guarantorSteps(x.guarantor),
    { key: 'vehicle', label: 'Vehicle, plate and driver’s licence', done: !!x.vehicle },
  ];
}

export function customerSteps(c: Customer): Step[] {
  return [
    { key: 'contact', label: 'Phone number confirmed', done: c.phoneVerified !== false },
    { key: 'identity', label: c.identity?.idType ? `${cap(idSummary(c.identity.idType))} check (name must match)` : 'ID check (name must match)', done: c.identity?.nin === 'passed' },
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
  if (u.role === 'artisan') {
    const all = [...u.skills, ...u.workers.flatMap((w) => w.skills)];
    if (!all.some((k) => k.status === 'approved')) out.push(all.some(reviewing) ? 'Skill video in review (within 24 hours)' : 'No approved skill yet');
  }
  return out;
}

export const readyForWork = (u: Artisan | Seller | Courier) => workBlockers(u).length === 0;
