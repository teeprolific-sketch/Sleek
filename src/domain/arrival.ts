import { areaPoint, distanceKm } from './geo';
import type { Address, ArrivalCheck, Job, MeetBy } from './types';

/**
 * Arrival check: before any work starts, Sleek confirms the right person is at the right door.
 *
 * 1. The customer chooses who meets the artisan: themselves, someone else (name and phone,
 *    who gets the door code by SMS), or nobody (they let the artisan start from their phone).
 * 2. At the door the artisan taps "I've arrived": their position must be at the address.
 * 3. A live selfie is matched against their verified ID (the assigned worker's on team jobs).
 * 4. They enter the customer's 4-digit door code, or the customer taps "Yes, let them start".
 * Only then can the job start. 4 wrong codes, a face that doesn't match twice, or the customer
 * saying "That's not them" blocks the start and alerts Sleek support at once.
 *
 * Nobody at the door: the artisan reports it and waits 30 minutes. If still nobody, it's a
 * customer no-show: the whole booking fee goes to the artisan, plus 10% of the job price for
 * the trip, and the rest is refunded. The customer can appeal within 14 days; Sleek decides
 * on the proof (check-in time, location, selfie, the chat and the job's timeline).
 */

export const DOOR_CODE_TRIES = 4;
export const FACE_TRIES = 2;
export const ARRIVAL_FACE_MIN = 0.85;
export const NO_SHOW_WAIT_MIN = 30;
export const NO_SHOW_TRIP_PCT = 0.1;
export const NO_SHOW_APPEAL_DAYS = 14;
/** The no-show money is held in Sleek Protect Pay as long as the customer can appeal. */
export const NO_SHOW_HOLD_DAYS = NO_SHOW_APPEAL_DAYS;
/** How close to the address counts as "at the door": exact map point, or only the area's centre. */
export const ARRIVE_RADIUS_KM = { exact: 0.2, area: 2 };
const HOUR = 3_600_000;
const MIN = 60_000;

/** A 4-digit code that isn't easy to guess (no 1111, 1234, 4321, 6000, 1212...). */
export function makeDoorCode(rand: () => number = Math.random): string {
  for (;;) {
    const code = String(Math.floor(rand() * 10_000)).padStart(4, '0');
    if (!weakCode(code)) return code;
  }
}

export function weakCode(code: string): boolean {
  const d = code.split('').map(Number);
  const same = d.every((x) => x === d[0]);
  const up = d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  const down = d.every((x, i) => i === 0 || x === d[i - 1] - 1);
  // 3 of the same digit (6000, 7177) or a pair repeated (1212).
  const triple = d.some((x) => d.filter((y) => y === x).length >= 3);
  const pairs = d[0] === d[2] && d[1] === d[3];
  return same || up || down || triple || pairs;
}

export function newArrival(meet: MeetBy = 'me', contact?: ArrivalCheck['contact'], rand?: () => number): ArrivalCheck {
  return { meet, contact: meet === 'someone' ? contact : undefined, code: makeDoorCode(rand), wrongCodes: 0 };
}

export function validContact(c: { name: string; phone: string } | undefined): string | null {
  if (!c || c.name.trim().length < 2) return 'Enter the name of the person who will meet the artisan.';
  if (c.phone.replace(/\D/g, '').length < 10) return 'Enter their phone number so Sleek can text them the door code.';
  return null;
}

/** The address's point on the map, and whether it's exact or just the area's centre. */
export function addressPoint(a: Pick<Address, 'lat' | 'lng' | 'area' | 'city'>): { point: [number, number]; exact: boolean } | null {
  if (a.lat != null && a.lng != null) return { point: [a.lat, a.lng], exact: true };
  const p = areaPoint(a.area, a.city);
  return p ? { point: p, exact: false } : null;
}

/** How far a position is from the job address, and whether that's close enough. */
export function checkDistance(a: Pick<Address, 'lat' | 'lng' | 'area' | 'city'>, pos: { lat: number; lng: number }): { km: number | null; ok: boolean } {
  const ap = addressPoint(a);
  if (!ap) return { km: null, ok: true };
  const km = Math.round(distanceKm(ap.point, [pos.lat, pos.lng]) * 100) / 100;
  return { km, ok: km <= (ap.exact ? ARRIVE_RADIUS_KM.exact : ARRIVE_RADIUS_KM.area) };
}

export type ArrivalStage = 'not_due' | 'arrive' | 'selfie' | 'code' | 'waiting_customer' | 'locked' | 'cleared';

/** Where the check-in stands for this job. */
export function arrivalStage(job: Pick<Job, 'status' | 'escrow' | 'window' | 'arrival'>, now: number): ArrivalStage {
  const a = job.arrival;
  if (a?.clearedAt) return 'cleared';
  if (a?.lockedAt) return 'locked';
  if (job.status !== 'funded' || job.escrow.state !== 'held') return 'not_due';
  if (!a?.arrivedAt) return now >= new Date(job.window.start).getTime() - HOUR ? 'arrive' : 'not_due';
  if (!a.selfie?.passed) return 'selfie';
  return a.meet === 'remote' ? 'waiting_customer' : 'code';
}

export function arrivalCleared(job: Pick<Job, 'arrival'>): boolean {
  return !!job.arrival?.clearedAt;
}

export function codeTriesLeft(a: Pick<ArrivalCheck, 'wrongCodes'>): number {
  return Math.max(0, DOOR_CODE_TRIES - a.wrongCodes);
}

/**
 * When the artisan may close the job as a no-show: 30 minutes after reporting nobody at the door,
 * counted from the booked start time if they arrived early (the customer isn't late before the time they booked),
 * plus the extra time the customer asked for with "I'm running late".
 */
export function noShowReadyAt(job: Pick<Job, 'arrival' | 'window'>): number | null {
  const a = job.arrival;
  if (!a?.nobodyAt) return null;
  return Math.max(new Date(a.nobodyAt).getTime(), new Date(job.window.start).getTime()) + (NO_SHOW_WAIT_MIN + (a.late?.minutes ?? 0)) * MIN;
}

/** "I'm running late": the customer can ask the artisan to wait 15 or 30 more minutes, once per job. */
export const LATE_OPTIONS = [15, 30] as const;
/** From 2 hours before the booked time until the job starts or closes. */
export const LATE_FROM_MIN = 120;

/** Why the customer can't say they're running late now, or null. */
export function runningLateProblem(job: Pick<Job, 'status' | 'arrival' | 'window' | 'noShow'>, minutes: number, now: number): string | null {
  const a = job.arrival;
  if (job.status !== 'funded' || !a || job.noShow) return 'You can only do this for a paid job that hasn’t started.';
  if (a.clearedAt) return 'The work has already been let in.';
  if (a.late) return `You already asked for ${a.late.minutes} more minutes. Message the artisan in the chat if you need longer.`;
  if (!(LATE_OPTIONS as readonly number[]).includes(minutes)) return 'Choose 15 or 30 minutes.';
  if (now < new Date(job.window.start).getTime() - LATE_FROM_MIN * MIN) return 'You can tell the artisan you’re running late from 2 hours before the booked time.';
  const ready = noShowReadyAt(job);
  if (ready != null && now >= ready) return 'The wait is already over. Message the artisan in the chat.';
  return null;
}

export function canCloseNoShow(job: Pick<Job, 'status' | 'arrival' | 'window'>, now: number): boolean {
  const a = job.arrival;
  const at = noShowReadyAt(job);
  return job.status === 'funded' && !!a?.selfie?.passed && !a.clearedAt && !a.lockedAt && at != null && now >= at;
}

/** Money on a customer no-show: fees go to the artisan in full, 10% of the job price for the trip, the rest back. */
export function noShowSplit(price: number, held: number, fees: number): { trip: number; refund: number; fees: number } {
  const trip = Math.min(held, Math.round(price * NO_SHOW_TRIP_PCT));
  return { trip, refund: held - trip, fees };
}

export function canAppealNoShow(job: Pick<Job, 'noShow'>, now: number): boolean {
  const n = job.noShow;
  return !!n && !n.appeal && now < new Date(n.at).getTime() + NO_SHOW_APPEAL_DAYS * 86_400_000;
}

/** "08012345678" → "•••• 5678" */
export function maskPhone(phone: string): string {
  return `•••• ${phone.replace(/\D/g, '').slice(-4)}`;
}

/** 3 customer no-shows within 90 days: for 60 days after the third, the full job price must be paid before an artisan travels. */
export const REPEAT_NO_SHOWS = 3;
export const REPEAT_WINDOW_DAYS = 90;
export const PAY_IN_FULL_DAYS = 60;

/** `noShowAts`: when each of the customer's no-shows happened (appeals upheld don't count). */
export function mustPayInFull(noShowAts: string[], now: number): boolean {
  const t = noShowAts.map((x) => new Date(x).getTime()).filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  for (let i = REPEAT_NO_SHOWS - 1; i < t.length; i++) {
    if (t[i] - t[i - REPEAT_NO_SHOWS + 1] <= REPEAT_WINDOW_DAYS * 86_400_000 && now - t[i] <= PAY_IN_FULL_DAYS * 86_400_000) return true;
  }
  return false;
}

/** A no-show that still counts against the customer. */
export function noShowCounts(job: Pick<Job, 'noShow'>): boolean {
  return !!job.noShow && job.noShow.appeal?.status !== 'reversed';
}

/** What the artisan's app may see of the arrival check: never the door code, and only a masked phone. */
export function artisanArrivalView(a: ArrivalCheck): ArrivalCheck {
  return { ...a, code: '', contact: a.contact ? { name: a.contact.name, phone: maskPhone(a.contact.phone) } : undefined };
}

/** A selfie older than this can't be used at the door (stops an old photo being replayed). */
export const SELFIE_MAX_AGE_MIN = 10;

export const DOOR_CODE_IN_CHAT = 'Don’t send the door code in chat. Give it at the door, once their face matches the photo in the app.';

/** The live door code written in a message ("4829", "4 8 2 9", "48-29"), which must only be given at the door. */
export function codeInMessage(job: Pick<Job, 'status' | 'arrival'>, text: string): boolean {
  const a = job.arrival;
  if (!a?.code || a.clearedAt || !['requested', 'price_agreed', 'funded'].includes(job.status)) return false;
  const joined = text.replace(/(\d)[\s.\-•_/]+(?=\d)/g, '$1');
  return new RegExp(`(?<!\\d)${a.code}(?!\\d)`).test(joined);
}

/** When held no-show money is paid to the artisan (if no appeal is waiting). */
export function noShowReleaseAt(closedAt: string): string {
  return new Date(new Date(closedAt).getTime() + NO_SHOW_HOLD_DAYS * 86_400_000).toISOString();
}

/** Held no-show money is due: the appeal window is over and no appeal is waiting for a decision. */
export function noShowReleaseDue(job: Pick<Job, 'noShow'>, now: number): boolean {
  const p = job.noShow?.payout;
  return !!p && p.status === 'held' && now >= new Date(p.releaseAt).getTime() && job.noShow!.appeal?.status !== 'open';
}

/** What a reversed appeal takes back out of the artisan's earnings: only what was already paid to them. */
export function noShowReversalDebit(n: NonNullable<Job['noShow']>): number {
  const notPaidYet = n.payout && n.payout.status !== 'paid' ? n.payout.amount : 0;
  return Math.max(0, Math.round((n.artisanNet - notPaidYet) * 100) / 100);
}

/** No-show money still held for an artisan, soonest first. */
export function heldNoShows(jobs: Pick<Job, 'artisanId' | 'noShow' | 'id' | 'title'>[], artisanId: string) {
  return jobs.filter((j) => j.artisanId === artisanId && j.noShow?.payout?.status === 'held').sort((a, b) => a.noShow!.payout!.releaseAt.localeCompare(b.noShow!.payout!.releaseAt));
}

/**
 * Sleek's commission actually earned on a job (naira): job money + fees. No-show money still on hold
 * isn't earned yet, and money returned to the customer after an appeal never is.
 */
export function commissionEarned(job: Pick<Job, 'escrow' | 'fees' | 'noShow'>): { job: number; fees: number } {
  const p = job.noShow?.payout;
  const fees = (job.fees ?? []).filter((f) => !(p?.status === 'held' && p.feeIds.includes(f.id)) && !(p?.status === 'returned' && f.status === 'released'));
  const jobPart = p?.status === 'held' || p?.status === 'returned' ? 0 : job.escrow.commission ?? 0;
  return { job: jobPart, fees: fees.reduce((t, f) => t + (f.commission ?? 0), 0) };
}
