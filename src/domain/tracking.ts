/**
 * Live job map. The artisan's position is shared ONLY while they're on the way to
 * a funded job (from "I'm on my way" until they start), and both sides see it.
 * After the job starts, live sharing stops. Positions in the demo are simulated
 * along a route; in production they come from the artisan app every few seconds
 * and the route/ETA from the maps provider.
 */
import { areaDistanceKm, areaPoint, distanceKm } from './geo';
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

export type LatLng = { lat: number; lng: number };

/** Nigeria's bounding box (with a small margin). Positions outside it are refused. */
export const NIGERIA_BOUNDS = { minLat: 4.0, maxLat: 14.0, minLng: 2.6, maxLng: 14.7 };
/** A live position older than this is shown as "last seen" rather than live. */
export const LIVE_STALE_MS = 2 * 60_000;

export function validPosition(p: LatLng): boolean {
  return Number.isFinite(p.lat) && Number.isFinite(p.lng) && p.lat >= NIGERIA_BOUNDS.minLat && p.lat <= NIGERIA_BOUNDS.maxLat && p.lng >= NIGERIA_BOUNDS.minLng && p.lng <= NIGERIA_BOUNDS.maxLng;
}

/** Live sharing is on only between "I'm on my way" and the start of work, on a paid job. */
export function sharingActive(job: Pick<Job, 'status' | 'enRouteAt' | 'escrow'>): boolean {
  return job.status === 'funded' && !!job.enRouteAt && job.escrow.state === 'held';
}

/** Decode a Google encoded polyline into points. */
export function decodePolyline(str: string): LatLng[] {
  const out: LatLng[] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  const next = () => {
    let shift = 0;
    let result = 0;
    let b: number;
    do {
      b = str.charCodeAt(i++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (i < str.length) {
    lat += next();
    lng += next();
    out.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return out;
}

/** Point a fraction `t` (0..1) of the way along a path. */
export function pointAlong(path: LatLng[], t: number): LatLng {
  if (path.length < 2) return path[0];
  const seg = path.slice(1).map((p, i) => Math.hypot(p.lat - path[i].lat, p.lng - path[i].lng));
  let d = Math.max(0, Math.min(1, t)) * seg.reduce((a, b) => a + b, 0);
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i]) {
      const k = seg[i] ? d / seg[i] : 0;
      return { lat: path[i].lat + (path[i + 1].lat - path[i].lat) * k, lng: path[i].lng + (path[i + 1].lng - path[i].lng) * k };
    }
    d -= seg[i];
  }
  return path[path.length - 1];
}

export interface LiveView {
  from: LatLng | null;
  to: LatLng | null;
  /** Where the pro is: their real position when fresh, else an estimate along the route. */
  position: LatLng | null;
  /** True when `position` came from the pro's phone in the last two minutes. */
  isLive: boolean;
  /** Distance and ETA left, from the live position (null when not live). */
  kmLeft: number | null;
  etaMin: number | null;
}

/** Map positions for a job: the pro's area, the job address and where the pro is now. */
export function liveView(job: Pick<Job, 'live' | 'address' | 'status' | 'enRouteAt' | 'escrow'>, from: { area: string; city: string }, progress: number, now: number): LiveView {
  const a = areaPoint(from.area, from.city);
  const b = areaPoint(job.address.area, job.address.city);
  const fromP = a ? { lat: a[0], lng: a[1] } : null;
  const toP = b ? { lat: b[0], lng: b[1] } : null;
  const fresh = !!job.live && sharingActive(job) && now - new Date(job.live.at).getTime() < LIVE_STALE_MS && validPosition(job.live);
  if (fresh && job.live) {
    const pos = { lat: job.live.lat, lng: job.live.lng };
    const km = toP ? Math.round(distanceKm([pos.lat, pos.lng], [toP.lat, toP.lng]) * 10) / 10 : null;
    return { from: fromP, to: toP, position: pos, isLive: true, kmLeft: km, etaMin: km == null ? null : km < 0.15 ? 0 : tripMinutes(km) };
  }
  const position = fromP && toP ? pointAlong([fromP, toP], progress) : fromP;
  return { from: fromP, to: toP, position, isLive: false, kmLeft: null, etaMin: null };
}
