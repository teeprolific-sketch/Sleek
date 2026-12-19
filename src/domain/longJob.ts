/**
 * Jobs that run over several days (2–3 days, weeks, months, up to a year). The artisan
 * confirms how many working days before the customer pays; the days are blocked
 * on their calendar, and they post a short update (note and photo) each day so
 * the customer can follow progress without being on site.
 */
import type { Job, TimeWindow } from './types';

/** Longest single job: a year of working days. */
export const MAX_DAYS = 365;
const DAY = 86_400_000;

export const DURATION_CHOICES = [
  { days: 1, label: 'Same day' },
  { days: 3, label: '2–3 days' },
  { days: 7, label: 'About a week' },
  { days: 21, label: '2–4 weeks' },
  { days: 60, label: '1–3 months' },
  { days: 180, label: 'Longer' },
] as const;

export const jobDays = (job: Pick<Job, 'days'>) => Math.max(1, job.days ?? 1);
/** "45 days · about 6 weeks" style help for long durations. */
export function daysLabel(days: number): string {
  const d = `${days} ${days === 1 ? 'day' : 'days'}`;
  if (days >= 60) return `${d} · about ${Math.round(days / 30)} months`;
  if (days >= 14) return `${d} · about ${Math.round(days / 7)} weeks`;
  return d;
}

export const isLongJob = (job: Pick<Job, 'days'>) => jobDays(job) > 1;

export function validDays(days: number): string | null {
  if (!Number.isInteger(days) || days < 1) return 'Choose at least 1 day.';
  if (days > MAX_DAYS) return 'Up to a year (365 days). Split longer work into more than one job.';
  return null;
}

/** The booking window for a job of `days` working days starting on the first day's slot. */
export function windowForDays(first: TimeWindow, days: number): TimeWindow {
  const end = new Date(first.end).getTime() + (Math.max(1, days) - 1) * DAY;
  return { start: first.start, end: new Date(end).toISOString() };
}

/** The first day's slot of a (possibly multi-day) window. */
export function firstDay(window: TimeWindow, days: number): TimeWindow {
  const end = new Date(window.end).getTime() - (Math.max(1, days) - 1) * DAY;
  return { start: window.start, end: new Date(Math.max(end, new Date(window.start).getTime() + 3_600_000)).toISOString() };
}

/** Which working day it is (1-based, capped at the job's days). */
export function dayOf(job: Pick<Job, 'days' | 'startedAt' | 'window'>, now: number): number {
  const from = new Date(job.startedAt ?? job.window.start);
  from.setHours(0, 0, 0, 0);
  const d = Math.floor((now - from.getTime()) / DAY) + 1;
  return Math.max(1, Math.min(jobDays(job), d));
}

/** The artisan can post one update per day while working. */
export function canPostUpdate(job: Pick<Job, 'status' | 'days' | 'startedAt' | 'window' | 'dayUpdates'>, now: number): { ok: boolean; reason?: string } {
  if (job.status !== 'in_progress') return { ok: false, reason: 'Updates are for jobs in progress.' };
  const d = dayOf(job, now);
  if ((job.dayUpdates ?? []).some((u) => u.day === d)) return { ok: false, reason: `You’ve posted today’s update (day ${d}).` };
  return { ok: true };
}

/** Days the customer hasn't had an update for (before today). */
export function missedUpdates(job: Pick<Job, 'status' | 'days' | 'startedAt' | 'window' | 'dayUpdates'>, now: number): number[] {
  if (job.status !== 'in_progress') return [];
  const today = dayOf(job, now);
  const have = new Set((job.dayUpdates ?? []).map((u) => u.day));
  return Array.from({ length: today - 1 }, (_, i) => i + 1).filter((d) => !have.has(d));
}
