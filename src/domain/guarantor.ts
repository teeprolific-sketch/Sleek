import type { Guarantor, GuarantorSubmission } from './types';
import { namesMatch } from './verification';

/**
 * Guarantor verification, two phases.
 *
 * Phase 1: Sleek texts the guarantor a code; the person types it in. This lets
 * onboarding continue.
 *
 * Phase 2: Sleek sends the guarantor a private live link that expires after
 * 48 hours. On camera they say their full name, their occupation and answer
 * one random question about themselves or the person they vouch for, then they
 * photograph their own physical ID (not a screen, scan or photocopy). The Sleek
 * team reviews it, within 24 hours. Until the guarantor is verified the account
 * can't receive jobs, sell or deliver.
 */

export const GUARANTOR_LINK_HOURS = 48;
export const GUARANTOR_VIDEO_MIN_SEC = 10;
export const GUARANTOR_VIDEO_MAX_SEC = 180;
export const GUARANTOR_FACE_THRESHOLD = 0.8;

/** Random questions. {name} is the person they vouch for. Some are about the guarantor, some about the relationship. */
export const GUARANTOR_QUESTIONS = [
  'What did you eat for breakfast today?',
  'What is the name of the street you live on?',
  'Which market or shopping place is closest to your house?',
  'How many years have you known {name}, and where did you first meet?',
  'What work does {name} do, and have you seen them do it?',
  'What colour is the shirt or top you are wearing right now?',
  'Which town or village is your family from?',
  'What year did you start your current occupation?',
  'Name one place where {name} has worked before.',
  'What is the name of your closest bus stop or junction?',
  'What did you do last weekend?',
  'Which church, mosque or association do you attend, if any?',
  'Tell us one thing {name} is good at, apart from their trade.',
  'What is the weather like where you are right now?',
  'What is the first thing you did when you woke up today?',
] as const;

export function pickQuestion(seed: string, personName: string): string {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const q = GUARANTOR_QUESTIONS[(h >>> 0) % GUARANTOR_QUESTIONS.length];
  return q.replace('{name}', personName.split(' ')[0]);
}

export function linkExpiresAt(sentAt: string): string {
  return new Date(new Date(sentAt).getTime() + GUARANTOR_LINK_HOURS * 3_600_000).toISOString();
}

export function linkExpired(g: Pick<Guarantor, 'link'>, now = Date.now()): boolean {
  return !!g.link && new Date(g.link.expiresAt).getTime() <= now;
}

export function hoursLeft(g: Pick<Guarantor, 'link'>, now = Date.now()): number {
  if (!g.link) return 0;
  return Math.max(0, Math.ceil((new Date(g.link.expiresAt).getTime() - now) / 3_600_000));
}

export const guarantorVerified = (g?: Guarantor) => g?.check === 'verified';

/** Where the guarantor is, in plain words. */
export function guarantorStage(g?: Guarantor, now = Date.now()): { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' } {
  if (!g) return { label: 'Not added', tone: 'neutral' };
  if (g.status !== 'confirmed') return { label: 'Waiting for SMS code', tone: 'warning' };
  switch (g.check ?? 'not_sent') {
    case 'verified':
      return { label: 'Verified', tone: 'success' };
    case 'submitted':
      return { label: 'Live check sent: Sleek team reviewing (within 24 hours)', tone: 'info' };
    case 'rejected':
      return { label: 'Live check not accepted', tone: 'danger' };
    case 'link_sent':
      return linkExpired(g, now) ? { label: 'Live link expired: send a new one', tone: 'danger' } : { label: `Live link sent: ${hoursLeft(g, now)}h left`, tone: 'warning' };
    default:
      return { label: 'Send the live link', tone: 'warning' };
  }
}

/**
 * What the guarantor types to match their video: full name (first and last),
 * occupation, home address and their answer. One clear message per field.
 */
export function guarantorFieldProblems(f: { statedName: string; statedOccupation: string; statedAddress?: string; answer: string }): Partial<Record<'name' | 'occupation' | 'address' | 'answer', string>> {
  const out: Partial<Record<'name' | 'occupation' | 'address' | 'answer', string>> = {};
  const words = (t: string) => t.trim().split(/\s+/).filter((w) => w.length > 1);
  if (!f.statedName.trim()) out.name = 'Enter your full name.';
  else if (words(f.statedName).length < 2) out.name = 'Enter your full name: first name and surname.';
  if (f.statedOccupation.trim().length < 3) out.occupation = 'Enter your occupation (your work).';
  const addr = (f.statedAddress ?? '').trim();
  if (!addr) out.address = 'Enter your home address.';
  else if (addr.length < 10 || words(addr).length < 3) out.address = 'Enter your full home address: house number, street and area.';
  if (words(f.answer).length < 2) out.answer = 'Answer the question in a few words.';
  return out;
}

/** Automated checks on what the guarantor sends, before the Sleek team reviews it. */
/** `forMinor`: the person vouched for is under 18, so the guarantor is their parent or guardian and must consent. */
export function checkGuarantorSubmission(g: Guarantor, s: Omit<GuarantorSubmission, 'submittedAt'>, now = Date.now(), forMinor = false): string[] {
  const problems: string[] = [];
  if (forMinor && !s.guardianConsent) problems.push('As their parent or guardian, confirm that you consent to them offering services on Sleek.');
  if (!g.link || g.check !== 'link_sent') problems.push('This link is no longer active.');
  else if (linkExpired(g, now)) problems.push(`This link expired. Links last ${GUARANTOR_LINK_HOURS} hours: ask for a new one.`);
  if (!namesMatch(g.name, s.statedName)) problems.push(`The full name you say must match the name you were registered with (${g.name}).`);
  const f = guarantorFieldProblems(s);
  if (f.name && !problems.some((p) => p.startsWith('The full name'))) problems.push(f.name);
  for (const k of ['occupation', 'address', 'answer'] as const) if (f[k]) problems.push(f[k]!);
  if (s.videoSec < GUARANTOR_VIDEO_MIN_SEC) problems.push(`Record at least ${GUARANTOR_VIDEO_MIN_SEC} seconds so we can hear all three answers.`);
  if (s.videoSec > GUARANTOR_VIDEO_MAX_SEC) problems.push('Keep the video under 3 minutes.');
  if (!s.livenessPassed) problems.push('We could not confirm a live person in the video.');
  if (s.faceMatchScore < GUARANTOR_FACE_THRESHOLD) problems.push('Your face in the video must match the photo on your ID.');
  if (!s.idPhotoOk) problems.push('Take a clear photo of your physical ID card or passport.');
  return problems;
}
