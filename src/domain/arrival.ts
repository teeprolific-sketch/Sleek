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

/** When the artisan may close the job as a no-show (30 minutes after reporting nobody at the door). */
export function noShowReadyAt(a: Pick<ArrivalCheck, 'nobodyAt'> | undefined): number | null {
  return a?.nobodyAt ? new Date(a.nobodyAt).getTime() + NO_SHOW_WAIT_MIN * MIN : null;
}

export function canCloseNoShow(job: Pick<Job, 'status' | 'arrival'>, now: number): boolean {
  const a = job.arrival;
  const at = noShowReadyAt(a);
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
