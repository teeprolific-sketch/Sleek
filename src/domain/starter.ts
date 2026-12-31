import type { Artisan, Customer, IdentityVerification, Job, JobStatus } from './types';

/**
 * Starting on Sleek with just your face.
 *
 * Customers: book your first 2 jobs straight away. From the 3rd, a live face
 * check (no ID card needed). It works in the app and on the web.
 *
 * Artisans, teams and agencies: a live face check opens the account and lets
 * you take your first 2 jobs. Before the 3rd you must finish the rest: your ID
 * (matched to your face), your guarantor and proof of your skills. Until then
 * there's no Sleek Verified badge and Sleek reminds you. After 2 jobs, nothing
 * new until it's done.
 */
export const STARTER_JOBS = 2;

/** A job uses a starter slot once the price is agreed (cancelled and declined jobs don't count). */
export const SLOT_STATUSES: readonly JobStatus[] = ['price_agreed', 'funded', 'in_progress', 'proof_submitted', 'completed', 'disputed', 'resolved'];
const usesSlot = (j: Job) => SLOT_STATUSES.includes(j.status);

/** The live face check (movements plus live questions) has passed. */
export const faceChecked = (id?: IdentityVerification) => id?.liveness === 'passed';

export const proJobsTaken = (artisanId: string, jobs: Job[]) => jobs.filter((j) => j.artisanId === artisanId && usesSlot(j)).length;
export const customerJobsTaken = (customerId: string, jobs: Job[]) => jobs.filter((j) => j.customerId === customerId && usesSlot(j)).length;

// ---- customers ---------------------------------------------------------------

/** Bookings left before the face check is needed (Infinity once it's done). */
export function customerStarterLeft(c: Pick<Customer, 'id' | 'identity'>, jobs: Job[]): number {
  if (faceChecked(c.identity)) return Infinity;
  return Math.max(0, STARTER_JOBS - customerJobsTaken(c.id, jobs));
}

/** The customer must do the face check before this booking. */
export const customerNeedsFaceCheck = (c: Pick<Customer, 'id' | 'identity'>, jobs: Job[]) => customerStarterLeft(c, jobs) === 0;

export const CUSTOMER_FACE_CHECK = 'Do your face check first. It takes about a minute: no ID card needed. Your first 2 bookings didn’t need it; from your 3rd, everyone does it.';

// ---- artisans, teams and agencies -----------------------------------------------

const allSkills = (a: Artisan) => [...a.skills, ...a.workers.filter((w) => w.active !== false).flatMap((w) => w.skills)];

/** Trades the artisan chose that are still in play (not rejected). */
export const chosenTrades = (a: Artisan): string[] => [...new Set(a.skills.filter((s) => s.status !== 'rejected').map((s) => s.categoryId))];
export const approvedTradesOf = (a: Artisan): string[] => [...new Set(allSkills(a).filter((s) => s.status === 'approved').map((s) => s.categoryId))];

export interface ProGate {
  /** Every check done: ID matched to the face, guarantor verified by Sleek, a skill approved. Shows the Sleek Verified badge. */
  verified: boolean;
  /** Face checked, account open, still in the first 2 jobs. */
  starter: boolean;
  /** Can be booked or take a new job now. */
  canWork: boolean;
  jobsTaken: number;
  /** Starter jobs left (0 once used up; Infinity when verified). */
  left: number;
  /** What's still to do for full verification, in plain words. */
  todo: string[];
}

/**
 * Where a professional stands. `fullyVerified` is the old "ready for work"
 * test (guarantor, approved skill, account open, not revoked) plus the ID.
 */
export function proGate(a: Artisan, jobs: Job[], fullyVerified: boolean): ProGate {
  const jobsTaken = proJobsTaken(a.id, jobs);
  const todo = proTodo(a);
  if (a.suspended) return { verified: false, starter: false, canWork: false, jobsTaken, left: 0, todo };
  if (fullyVerified) return { verified: true, starter: false, canWork: true, jobsTaken, left: Infinity, todo: [] };
  const open = !!a.activatedAt && faceChecked(a.identity) && a.identity.postReview !== 'revoked' && chosenTrades(a).length > 0;
  const left = open ? Math.max(0, STARTER_JOBS - jobsTaken) : 0;
  return { verified: false, starter: open && left > 0, canWork: open && left > 0, jobsTaken, left, todo };
}

/** The checks still to do after the face check. */
export function proTodo(a: Artisan): string[] {
  const out: string[] = [];
  if (!faceChecked(a.identity)) out.push('Face check');
  if (a.identity.nin !== 'passed' || a.identity.faceMatch !== 'passed') out.push('ID check');
  if (a.guarantor?.check !== 'verified') out.push('Guarantor');
  if (a.accountType !== 'individual' && !a.business?.completedOnboarding) out.push(a.accountType === 'agency' ? 'Business registration (CAC)' : 'Team details');
  if (!allSkills(a).some((s) => s.status === 'approved')) out.push('Skill verification');
  return out;
}

/** Can customers book this provider for this trade right now? */
export function offersTrade(a: Artisan, categoryId: string, gate: ProGate): boolean {
  if (!gate.canWork) return false;
  if (gate.verified) return approvedTradesOf(a).includes(categoryId);
  return chosenTrades(a).includes(categoryId);
}

/** Trades customers can book them for now. */
export const bookableTrades = (a: Artisan, gate: ProGate): string[] => (!gate.canWork ? [] : gate.verified ? approvedTradesOf(a) : chosenTrades(a));

export function starterMessage(gate: ProGate): string {
  const list = gate.todo.join(', ').toLowerCase();
  if (gate.verified) return '';
  if (gate.left === 0) return `You’ve done your ${STARTER_JOBS} starter jobs. To take more, finish: ${list}.`;
  return `${gate.left} starter job${gate.left === 1 ? "" : "s"} left. Before your 3rd job, finish: ${list}.`;
}

export const PRO_LOCKED = (todo: string[]) => `You’ve done your ${STARTER_JOBS} starter jobs. Finish your verification to take more: ${todo.join(', ').toLowerCase()}.`;
export const PRO_NOT_TAKING = 'This professional is finishing their Sleek verification and can’t take new bookings yet.';

/** How often Sleek reminds a starter to finish verification. */
export const STARTER_REMIND_HOURS = 24;
