import { readyForWork } from './activation';
import { BLOCKING_STATUSES } from './escrow';
import type { Artisan, Job, SkillVerification, TimeWindow, Worker } from './types';

/**
 * Availability & booking rules.
 *
 * - Every job has an agreed time window.
 * - A worker can hold many jobs as long as the windows never overlap.
 * - A future funded booking does NOT make the artisan unavailable today; it only
 *   blocks its own window.
 * - Team/Agency accounts are as available as their free, skill-verified workers.
 * - A job over several days only blocks its working hours on each of those days,
 *   so the artisan can take other jobs on the same day at times that don't clash.
 */

export const BUFFER_MINUTES = 30; // travel/setup gap required between two jobs

const t = (iso: string) => new Date(iso).getTime();

export function overlaps(a: TimeWindow, b: TimeWindow, bufferMinutes = BUFFER_MINUTES): boolean {
  const buf = bufferMinutes * 60_000;
  return t(a.start) < t(b.end) + buf && t(b.start) < t(a.end) + buf;
}

const DAY = 86_400_000;

/** The hours a booking actually takes: one slot, or the same slot on each working day. */
export function dailySlots(window: TimeWindow, days = 1): TimeWindow[] {
  const n = Math.max(1, Math.floor(days));
  if (n === 1) return [window];
  const s = t(window.start);
  const firstEnd = Math.max(t(window.end) - (n - 1) * DAY, s + 3_600_000);
  return Array.from({ length: n }, (_, i) => ({ start: new Date(s + i * DAY).toISOString(), end: new Date(firstEnd + i * DAY).toISOString() }));
}

/** Do two bookings clash at any point (with the travel gap)? */
export function bookingsClash(a: TimeWindow, aDays: number | undefined, b: TimeWindow, bDays: number | undefined, bufferMinutes = BUFFER_MINUTES): boolean {
  if (!overlaps(a, b, bufferMinutes)) return false; // quick check on the full span
  const as = dailySlots(a, aDays);
  const bs = dailySlots(b, bDays);
  // Daily slots repeat at the same time each day, so only the slots of `b` within a day of a slot of `a` can clash.
  const b0 = t(bs[0].start);
  return as.some((x) => {
    const from = Math.floor((t(x.start) - b0) / DAY) - 1;
    const to = Math.floor((t(x.end) - b0) / DAY) + 1;
    for (let k = Math.max(0, from); k <= Math.min(bs.length - 1, to); k++) if (overlaps(x, bs[k], bufferMinutes)) return true;
    return false;
  });
}

export function isValidWindow(w: TimeWindow, now: number): string | null {
  if (!(t(w.end) > t(w.start))) return 'The end time must be after the start time.';
  if (t(w.start) < now - 5 * 60_000) return 'Pick a time in the future.';
  if (t(w.end) - t(w.start) > 14 * 24 * 3_600_000) return 'A single booking can’t be longer than 14 days.';
  return null;
}

/** The worker IDs an artisan account can deploy. Individuals are their own single worker. */
export function workerIdsOf(artisan: Artisan): string[] {
  if (artisan.accountType === 'individual' || artisan.workers.length === 0) return [artisan.id];
  return artisan.workers.filter((w) => w.active).map((w) => w.id);
}

/**
 * Can this person do this trade? Always: a skill approved by the Sleek team
 * and a live face check. Workers also need their ID once the account is fully
 * verified; before the first transaction their face check is enough. Whether
 * the account can take work at all is checked by the caller (proGateOf).
 */
export function workerSkillApproved(artisan: Artisan, workerId: string, categoryId: string): boolean {
  const ok = (s: SkillVerification) => s.categoryId === categoryId && s.status === 'approved';
  if (workerId === artisan.id) return artisan.identity.liveness === 'passed' && artisan.skills.some(ok);
  const w = artisan.workers.find((x) => x.id === workerId);
  if (!w || !w.active || !w.skills.some(ok)) return false;
  if (w.identity.faceMatch === 'passed') return true;
  const starter = !!artisan.activatedAt && artisan.identity.liveness === 'passed' && !readyForWork(artisan);
  return starter && w.identity.liveness === 'passed';
}

export function blockingJobsFor(jobs: Job[], artisanId: string, workerId: string): Job[] {
  return jobs.filter(
    (j) => j.artisanId === artisanId && BLOCKING_STATUSES.includes(j.status) && (j.workerId ?? artisanId) === workerId,
  );
}

/** `days`: the booking being checked runs over that many working days (same hours each day). */
export function workerFreeFor(jobs: Job[], artisan: Artisan, workerId: string, window: TimeWindow, days = 1): boolean {
  return !blockingJobsFor(jobs, artisan.id, workerId).some((j) => bookingsClash(j.window, j.days, window, days));
}

/** Workers that are skill-approved and free for the window. */
export function freeWorkersFor(jobs: Job[], artisan: Artisan, categoryId: string, window: TimeWindow, days = 1): string[] {
  return workerIdsOf(artisan).filter((wid) => workerSkillApproved(artisan, wid, categoryId) && workerFreeFor(jobs, artisan, wid, window, days));
}

export function withinWorkingHours(artisan: Artisan, window: TimeWindow): boolean {
  const start = new Date(window.start);
  const hours = artisan.workingHours[start.getDay()];
  if (!hours) return false;
  const startH = start.getHours() + start.getMinutes() / 60;
  const end = new Date(window.end);
  const sameDay = end.toDateString() === start.toDateString();
  const endH = sameDay ? end.getHours() + end.getMinutes() / 60 : 24;
  // Multi-day jobs only need to start within working hours.
  return startH >= hours.start && (sameDay ? endH <= hours.end : startH < hours.end);
}

export type AvailabilityState = 'available' | 'on_job' | 'offline' | 'fully_booked';

export const AVAILABILITY_LABEL: Record<AvailabilityState, string> = {
  available: 'Available',
  on_job: 'On Job',
  offline: 'Unavailable',
  fully_booked: 'Fully Booked',
};

/** Holiday / sick / travel blocks set by the artisan. */
export function onTimeOff(artisan: Artisan, window: TimeWindow): boolean {
  return (artisan.timeOff ?? []).some((t) => overlaps(t, window, 0));
}

/** Current, real availability. Only `available` artisans are shown in search. */
export function availabilityNow(jobs: Job[], artisan: Artisan, now: number): AvailabilityState {
  if (!artisan.online) return 'offline';
  if (!artisan.identity || artisan.identity.liveness !== 'passed') return 'offline';
  if (onTimeOff(artisan, { start: new Date(now).toISOString(), end: new Date(now + 60_000).toISOString() })) return 'offline';
  const ids = workerIdsOf(artisan);
  const nowWindow: TimeWindow = { start: new Date(now).toISOString(), end: new Date(now + 60 * 60_000).toISOString() };
  const busy = ids.filter((wid) => !workerFreeFor(jobs, artisan, wid, nowWindow));
  if (busy.length === 0) return 'available';
  if (busy.length < ids.length) return 'available'; // team/agency with free capacity
  const onJob = jobs.some(
    (j) => j.artisanId === artisan.id && j.status === 'in_progress',
  );
  return onJob ? 'on_job' : 'fully_booked';
}

/** Is the artisan bookable for this category and window right now? */
/** Offline artisans can still be booked for times at least this far ahead. */
export const OFFLINE_NOTICE_MS = 2 * 3_600_000;

export function bookableFor(jobs: Job[], artisan: Artisan, categoryId: string, window: TimeWindow, days = 1, now = Date.now()): { ok: boolean; reason?: string; workers: string[] } {
  if (artisan.suspended || artisan.identity.postReview === 'revoked') return { ok: false, reason: 'This artisan isn’t taking bookings.', workers: [] };
  // Offline means “not taking jobs right now”: it blocks jobs that start soon, never a date booked ahead.
  if (!artisan.online && new Date(window.start).getTime() < now + OFFLINE_NOTICE_MS) return { ok: false, reason: 'This artisan is offline right now. Pick a later time.', workers: [] };
  if (artisan.identity.liveness !== 'passed') return { ok: false, reason: 'Identity not verified.', workers: [] };
  if (![artisan.id, ...artisan.workers.map((w) => w.id)].some((wid) => workerSkillApproved(artisan, wid, categoryId))) {
    return { ok: false, reason: 'Not skill-verified for this service.', workers: [] };
  }
  if (!withinWorkingHours(artisan, dailySlots(window, days)[0])) return { ok: false, reason: 'Outside this artisan’s working hours.', workers: [] };
  if (dailySlots(window, days).some((w) => onTimeOff(artisan, w))) return { ok: false, reason: 'The artisan is on time off then.', workers: [] };
  const workers = freeWorkersFor(jobs, artisan, categoryId, window, days);
  if (workers.length === 0) return { ok: false, reason: 'Already booked for an overlapping time.', workers: [] };
  return { ok: true, workers };
}

/** Free slots of `durationMin` for a day, used by the booking time picker. */
export function suggestSlots(jobs: Job[], artisan: Artisan, categoryId: string, day: Date, durationMin: number, now: number): TimeWindow[] {
  const hours = artisan.workingHours[day.getDay()];
  if (!hours) return [];
  const slots: TimeWindow[] = [];
  for (let h = hours.start; h + durationMin / 60 <= hours.end; h += 1) {
    const s = new Date(day);
    s.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0);
    const e = new Date(s.getTime() + durationMin * 60_000);
    if (s.getTime() < now + 30 * 60_000) continue;
    const w = { start: s.toISOString(), end: e.toISOString() };
    if (bookableFor(jobs, artisan, categoryId, w).ok) slots.push(w);
  }
  return slots;
}

export function findWorker(artisan: Artisan, workerId?: string): Worker | undefined {
  return workerId ? artisan.workers.find((w) => w.id === workerId) : undefined;
}
