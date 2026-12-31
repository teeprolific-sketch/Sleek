import type { SkillPhoto, Category, IdentityVerification, SkillVerification, SkillVideo } from './types';

/**
 * Verification rules — designed to be hard to fake.
 *
 * Identity: ID document check with the issuing authority (NIN, passport,
 * driver's licence, voter's card, ...) + a photo of the physical document +
 * live face check (active liveness challenges) + live random questions answered
 * on camera (proves a real person, not a bot) + face match with the document.
 *
 * Skills: every skill needs proof-of-work photos taken in the Sleek camera that
 * show the artisan themselves, face visible, doing the work. The face must match
 * the verified identity. Each skill is approved separately. High-risk trades
 * always get human review and may need a certificate.
 */

export const FACE_MATCH_THRESHOLD = 0.85;
export const SKILL_VIDEO_FACE_THRESHOLD = 0.8;
export const MIN_SKILL_VIDEO_SEC = 30;
/** Skill videos can be up to 10 minutes long. */
export const MAX_SKILL_VIDEO_SEC = 600;

/** The Sleek team decides every verification (skill videos, guarantor live checks, flagged IDs) within 24 hours. */
export const REVIEW_SLA_HOURS = 24;

export function reviewDueAt(submittedAt: string): string {
  return new Date(new Date(submittedAt).getTime() + REVIEW_SLA_HOURS * 3_600_000).toISOString();
}

/** Hours left before the review is overdue (negative = overdue). */
export function reviewHoursLeft(submittedAt: string, now = Date.now()): number {
  return Math.round((new Date(reviewDueAt(submittedAt)).getTime() - now) / 3_600_000);
}

export function isValidNIN(nin: string): boolean {
  return /^\d{11}$/.test(nin.replace(/\s/g, ''));
}

export function emptyIdentity(): IdentityVerification {
  return { nin: 'not_started', liveness: 'not_started', faceMatch: 'not_started' };
}

export type IdentityStep = 'nin' | 'liveness' | 'face_match' | 'done';

/** Everyone starts with the live face check; the ID (where needed) is matched to it after. */
export function nextIdentityStep(id: IdentityVerification): IdentityStep {
  if (id.liveness !== 'passed') return 'liveness';
  if (id.nin !== 'passed') return 'nin';
  if (id.faceMatch !== 'passed') return 'face_match';
  return 'done';
}

/** Liveness challenges are randomised per attempt so pre-recorded videos fail. */
export const LIVENESS_CHALLENGES = [
  { id: 'blink', prompt: 'Blink slowly twice' },
  { id: 'left', prompt: 'Turn your head to the left' },
  { id: 'right', prompt: 'Turn your head to the right' },
  { id: 'smile', prompt: 'Smile' },
  { id: 'nod', prompt: 'Nod your head' },
  { id: 'up', prompt: 'Look up' },
] as const;

export function pickChallenges(seed: number, count = 3): (typeof LIVENESS_CHALLENGES)[number][] {
  const pool = [...LIVENESS_CHALLENGES];
  const out: (typeof LIVENESS_CHALLENGES)[number][] = [];
  let x = seed || 1;
  while (out.length < count && pool.length) {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    out.push(pool.splice(x % pool.length, 1)[0]);
  }
  return out;
}

/**
 * Live random questions, answered out loud on camera straight after the face
 * movements. A different pair every time, so a bot or a pre-recorded video
 * can't pass. (Production: the speech is transcribed and checked, and the lips
 * must move with it.)
 */
export const LIVE_QUESTIONS = [
  { id: 'q_day', prompt: 'Say today’s day of the week' },
  { id: 'q_count', prompt: 'Count from 1 to 5 out loud' },
  { id: 'q_name_trade', prompt: 'Say your first name and your trade' },
  { id: 'q_colour', prompt: 'What colour is your top?' },
  { id: 'q_fingers', prompt: 'Hold up three fingers and say “three”' },
  { id: 'q_city', prompt: 'Which city are you in right now?' },
  { id: 'q_numbers', prompt: 'Read out these numbers: 7 · 2 · 9' },
] as const;

export function pickQuestions(seed: number, count = 2): (typeof LIVE_QUESTIONS)[number][] {
  const pool = [...LIVE_QUESTIONS];
  const out: (typeof LIVE_QUESTIONS)[number][] = [];
  let x = (seed ^ 0x5bd1e995) & 0x7fffffff || 7;
  while (out.length < count && pool.length) {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    out.push(pool.splice(x % pool.length, 1)[0]);
  }
  return out;
}

export interface VideoCheck {
  ok: boolean;
  problems: string[];
}

/** Automated gate before a skill video goes to review. */
export function checkSkillVideo(video: SkillVideo): VideoCheck {
  const problems: string[] = [];
  if (video.durationSec < MIN_SKILL_VIDEO_SEC) problems.push(`Record at least ${MIN_SKILL_VIDEO_SEC} seconds of live work.`);
  if (video.durationSec > MAX_SKILL_VIDEO_SEC) problems.push(`Keep the video to ${MAX_SKILL_VIDEO_SEC / 60} minutes or less.`);
  if (!video.livenessPassed) problems.push('We could not confirm a live person in the video.');
  if (video.faceMatchScore < SKILL_VIDEO_FACE_THRESHOLD) problems.push('Your face must show clearly in the video and match your live face check.');
  return { ok: problems.length === 0, problems };
}

/**
 * Status after automated checks. A video that passes every automated check
 * (recorded live in the app or posted from the phone, 30 seconds to 10
 * minutes, a live person, face matching the live face check) goes to the Sleek team, who watch it and approve
 * or reject it within 24 hours. The skill shows on the platform, and the
 * artisan can receive jobs for it, only after that approval.
 */
export function statusAfterAutoCheck(_category: Category, check: VideoCheck): SkillVerification['status'] {
  if (!check.ok) return 'rejected';
  return 'in_review';
}

/** Failed attempts allowed before self-service verification locks for a Trust review. */
export const MAX_VERIFICATION_FAILURES = 3;

/** One-way hash of a NIN (FNV-1a). Lets us detect a NIN reused across accounts without storing it. */
export function hashNIN(nin: string): string {
  let h = 2166136261;
  for (const ch of `sleek-nin:${nin.replace(/\D/g, '')}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0).toString(16).padStart(8, '0');
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w.length > 1);

/** The name on the NIN record must contain the account's first and last name (any order). */
export function namesMatch(accountName: string, recordName: string): boolean {
  const acct = norm(accountName);
  const rec = new Set(norm(recordName));
  if (acct.length < 2) return false;
  return rec.has(acct[0]) && rec.has(acct[acct.length - 1]);
}

export function canSubmitSkill(identity: IdentityVerification, current?: SkillVerification): string | null {
  if (identity.faceMatch !== 'passed') return 'Finish identity verification (ID, liveness and face match) first.';
  if (current && (current.status === 'approved')) return 'This skill is already verified.';
  if (current && (current.status === 'submitted' || current.status === 'in_review')) return 'This skill is already being reviewed.';
  return null;
}

export const SKILL_STATUS_LABEL: Record<SkillVerification['status'], string> = {
  not_started: 'Not started',
  submitted: 'Checking photos',
  in_review: 'Sleek team reviewing (within 24h)',
  approved: 'Verified',
  rejected: 'Rejected',
  needs_more: 'More proof needed',
};

// ---------------------------------------------------------------------------
// Proof-of-work photos (replace skill videos)
// ---------------------------------------------------------------------------

/** Each skill needs at least 3 (at most 6) photos of the artisan doing the work, face visible. */
export const MIN_SKILL_PHOTOS = 3;
export const MAX_SKILL_PHOTOS = 6;
export const SKILL_PHOTO_FACE_THRESHOLD = 0.8;

/** Automated checks on proof-of-work photos: taken in the app, the artisan's own face in every photo, no reused photos. */
export function checkSkillPhotos(photos: SkillPhoto[]): VideoCheck {
  const problems: string[] = [];
  if (photos.length < MIN_SKILL_PHOTOS) problems.push(`Add at least ${MIN_SKILL_PHOTOS} photos of yourself doing the work.`);
  if (photos.length > MAX_SKILL_PHOTOS) problems.push(`Use ${MAX_SKILL_PHOTOS} photos or fewer.`);
  if (photos.some((p) => !p.takenInApp)) problems.push('Photos must be taken in the Sleek camera.');
  const noFace = photos.filter((p) => !p.faceVisible).length;
  if (noFace) problems.push(`${noFace === 1 ? 'One photo doesn’t' : `${noFace} photos don’t`} show your face. Every photo must show you doing the work.`);
  else if (photos.some((p) => p.faceMatchScore < SKILL_PHOTO_FACE_THRESHOLD)) problems.push('The face in your photos must match your verified ID.');
  if (new Set(photos.map((p) => p.captureHash)).size !== photos.length) problems.push('The same photo was used twice.');
  return { ok: problems.length === 0, problems };
}
