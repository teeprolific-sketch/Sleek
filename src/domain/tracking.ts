/**
 * Live job map. The artisan's position is shared ONLY while they're on the way to
 * a funded job (from "I'm on my way" until they start), and both sides see it.
 * After the job starts, live sharing stops. Positions in the demo are simulated
 * along a route; in production they come from the artisan app every few seconds
 * and the route/ETA from the maps provider.
 */
import { areaDistanceKm } from './geo';
import type { Job } from './types';

export type TrackPhase = 'waiting' | 'on_the_way' | 'arriving' | 'arrived' | 'working' | 'ended';

/** Average Lagos traffic speed used for the ETA estimate. */
export const AVG_SPEED_KMH = 18;
/** Demo: a trip plays out in this many minutes so it can be watched end to end. */
export const DEMO_TRIP_MINUTES = 12;

export function canTrack(job: Job): boolean {
  return job.escrow.state === 'held' && (job.status === 'funded' || job.status === 'in_progress');
}

export function tripMinutes(km: number | null): number {
  const k = km == null ? 6 : Math.max(1, km);
  return Math.max(6, Math.round((k / AVG_SPEED_KMH) * 60) + 4);
}

export interface TrackState {
  phase: TrackPhase;
  /** 0..1 along the route. */
  progress: number;
  etaMin: number | null;
  km: number | null;
  live: boolean;
}

export function trackState(job: Job, from: { area: string; city: string } | null, to: { area: string; city: string } | null, now: number, tripMin?: number): TrackState {
  const km = from && to ? areaDistanceKm(from, to) : null;
  if (!canTrack(job)) return { phase: 'ended', progress: 1, etaMin: null, km, live: false };
  if (job.status === 'in_progress') return { phase: 'working', progress: 1, etaMin: null, km, live: false };
  if (!job.enRouteAt) return { phase: 'waiting', progress: 0, etaMin: null, km, live: false };
  const total = tripMin ?? tripMinutes(km);
  const elapsed = (now - new Date(job.enRouteAt).getTime()) / 60000;
  const progress = Math.max(0, Math.min(1, elapsed / total));
  const etaMin = Math.max(0, Math.ceil(total - elapsed));
  const phase: TrackPhase = progress >= 1 ? 'arrived' : etaMin <= 3 ? 'arriving' : 'on_the_way';
  const kmLeft = km == null ? null : Math.round(km * (1 - progress) * 10) / 10;
  return { phase, progress, etaMin: phase === 'arrived' ? 0 : etaMin, km: kmLeft, live: phase !== 'arrived' };
}

export function phaseLabel(p: TrackPhase): string {
  return { waiting: 'Not left yet', on_the_way: 'On the way', arriving: 'Almost there', arrived: 'Arrived', working: 'Working now', ended: 'Tracking ended' }[p];
}

/** The job a "Live map" shortcut should open: one on the way first, then the next paid booking. */
export function trackableJob(jobs: Job[], userId: string | undefined): Job | undefined {
  if (!userId) return undefined;
  const mine = jobs.filter((j) => (j.customerId === userId || j.artisanId === userId) && canTrack(j) && j.status === 'funded');
  return mine.find((j) => j.enRouteAt) ?? [...mine].sort((a, b) => a.window.start.localeCompare(b.window.start))[0];
}
