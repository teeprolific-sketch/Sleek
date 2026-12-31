import type { Artisan, Customer, IdentityVerification, Job, JobStatus } from './types';

/**
 * Starting on Sleek with your face.
 *
 * Everyone does a live face check when they join (movements plus live
 * questions, in the app or on the web).
 *
 * Customers: the face check is their whole check. No ID card, ever.
 *
 * Artisans, teams and agencies: the face check, the trades they offer and
 * proof of work approved by the Sleek team (a video or live recording with
 * their face showing) open the account. Then they can do ONE transaction: a
 * first job, or a first listing on Sleek Services (listing always needs the
 * ID, see LIST_NEEDS_ID). Before anything new, they
 * must finish the rest: their ID (matched to their face), their guarantor and,
 * for teams and agencies, the team or CAC details. Sleek reminds them. The
 * Sleek Verified badge shows only once that's all done.
 */
export const STARTER_TRANSACTIONS = 1;

/** ID checked and matched to the live face check. One check per person: it counts everywhere on Sleek. */
export const idChecked = (i?: Pick<IdentityVerification, 'nin' | 'faceMatch'>) => i?.nin === 'passed' && i?.faceMatch === 'passed';

/** Listing on Sleek Services always needs the ID (riders and sellers too). */
export const LIST_NEEDS_ID = 'Verify your ID to list on Sleek Services. It’s matched to your face check, takes about 3 minutes, and then counts everywhere on Sleek.';


/** A job counts as a transaction once the price is agreed (cancelled and declined jobs don't count). */
export const SLOT_STATUSES: readonly JobStatus[] = ['price_agreed', 'funded', 'in_progress', 'proof_submitted', 'completed', 'disputed', 'resolved'];
const usesSlot = (j: Job) => SLOT_STATUSES.includes(j.status);

/** The live face check (movements plus live questions) has passed. */
export const faceChecked = (id?: IdentityVerification) => id?.liveness === 'passed';

export const proJobsTaken = (artisanId: string, jobs: Job[]) => jobs.filter((j) => j.artisanId === artisanId && usesSlot(j)).length;
/** Jobs plus listings on Sleek Services: anything done on Sleek counts. */
export const proTransactions = (a: Pick<Artisan, 'id' | 'listingsMade'>, jobs: Job[]) => proJobsTaken(a.id, jobs) + (a.listingsMade ?? 0);
export const customerJobsTaken = (customerId: string, jobs: Job[]) => jobs.filter((j) => j.customerId === customerId && usesSlot(j)).length;

// ---- customers ---------------------------------------------------------------

/** Customers do the face check when they join; nothing can be booked before it. No ID card, ever. */
export const customerNeedsFaceCheck = (c: Pick<Customer, 'identity'>) => !faceChecked(c.identity);

export const CUSTOMER_FACE_CHECK = 'Do your live face check first. It takes about a minute and no ID card is needed.';

// ---- artisans, teams and agencies -----------------------------------------------

const allSkills = (a: Artisan) => [...a.skills, ...a.workers.filter((w) => w.active !== false).flatMap((w) => w.skills)];

/** Trades the artisan chose that are still in play (not rejected). */
export const chosenTrades = (a: Artisan): string[] => [...new Set(a.skills.filter((s) => s.status !== 'rejected').map((s) => s.categoryId))];
export const approvedTradesOf = (a: Artisan): string[] => [...new Set(allSkills(a).filter((s) => s.status === 'approved').map((s) => s.categoryId))];

export interface ProGate {
  /** Every check done: face, ID matched to the face, guarantor, team/CAC details, a skill approved. Shows the Sleek Verified badge. */
  verified: boolean;
  /** Account open (face check + approved skill), first transaction not used yet. */
  starter: boolean;
  /** Can be booked, take a new job or list on Sleek Services now. */
  canWork: boolean;
  /** Jobs plus Sleek Services listings so far. */
  jobsTaken: number;
  /** Free transactions left before the ID check (0 once used; Infinity when verified). */
  left: number;
  /** What's still to do, in plain words. */
  todo: string[];
}

/** To open the account: face check and at least one skill approved by the Sleek team. */
export const proOpen = (a: Artisan) => !!a.activatedAt && faceChecked(a.identity) && a.identity.postReview !== 'revoked' && approvedTradesOf(a).length > 0;

/** Where a professional stands. `fullyVerified` is readyForWork (every check, ID included). */
export function proGate(a: Artisan, jobs: Job[], fullyVerified: boolean): ProGate {
  const jobsTaken = proTransactions(a, jobs);
  const todo = proTodo(a);
  if (a.suspended) return { verified: false, starter: false, canWork: false, jobsTaken, left: 0, todo };
  if (fullyVerified) return { verified: true, starter: false, canWork: true, jobsTaken, left: Infinity, todo: [] };
  const open = proOpen(a);
  const left = open ? Math.max(0, STARTER_TRANSACTIONS - jobsTaken) : 0;
  return { verified: false, starter: open && left > 0, canWork: open && left > 0, jobsTaken, left, todo };
}

/** Before the first job: face check and approved proof of work. */
export function proStartTodo(a: Artisan): string[] {
  const out: string[] = [];
  if (!faceChecked(a.identity)) out.push('Face check');
  if (!allSkills(a).some((s) => s.status === 'approved')) out.push(allSkills(a).some((s) => s.status === 'submitted' || s.status === 'in_review') ? 'Proof of work (Sleek team reviewing)' : 'Proof of work');
  return out;
}

/** Everything still to do (start checks first, then the ones due after the first transaction). */
export function proTodo(a: Artisan): string[] {
  const out = proStartTodo(a);
  if (a.identity.nin !== 'passed' || a.identity.faceMatch !== 'passed') out.push('ID check');
  if (a.guarantor?.check !== 'verified') out.push('Guarantor');
  if (a.accountType !== 'individual' && !a.business?.completedOnboarding) out.push(a.accountType === 'agency' ? 'Business registration (CAC)' : 'Team details');
  return out;
}

/** Can customers book this provider for this trade right now? Only approved trades, always. */
export const offersTrade = (a: Artisan, categoryId: string, gate: ProGate): boolean => gate.canWork && approvedTradesOf(a).includes(categoryId);

/** Trades customers can book them for now. */
export const bookableTrades = (a: Artisan, gate: ProGate): string[] => (gate.canWork ? approvedTradesOf(a) : []);

/** “ID check, guarantor, team details”: lower case except names like ID and CAC. */
export const todoList = (todo: string[]) => todo.map((t) => (/^(ID|CAC)\b/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1))).join(', ');

export function starterMessage(gate: ProGate): string {
  const list = todoList(gate.todo);
  if (gate.verified) return '';
  if (gate.left === 0) return `You’ve done your first transaction on Sleek. To do more, finish: ${list}.`;
  return `You can take your first job now. After that, finish: ${list}.`;
}

export const PRO_LOCKED = (todo: string[]) => `You’ve done your first transaction on Sleek. Finish your verification to do more: ${todoList(todo)}.`;
export const PRO_NOT_TAKING = 'This professional is finishing their Sleek verification and can’t take new bookings yet.';

/** How often Sleek reminds a professional to finish verification. */
export const STARTER_REMIND_HOURS = 24;
