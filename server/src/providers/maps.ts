import { decodePolyline, type LatLng } from '../../../src/domain/tracking';

export interface Route {
  points: LatLng[];
  /** Seconds, in current traffic when the provider gives it. */
  durationSec: number | null;
  meters: number | null;
  provider: 'google' | 'straight_line';
}

export interface MapsProvider {
  route(from: LatLng, to: LatLng): Promise<Route>;
}

/** No maps key: a straight line, and the app estimates the time from distance. */
export class StraightLineMaps implements MapsProvider {
  async route(from: LatLng, to: LatLng): Promise<Route> {
    return { points: [from, to], durationSec: null, meters: null, provider: 'straight_line' };
  }
}

/**
 * Google Directions (driving, with live traffic). The key stays on the server so it
 * never ships inside the app. Falls back to a straight line if Google fails.
 */
export class GoogleMaps implements MapsProvider {
  constructor(
    private key: string,
    private fetcher: typeof fetch = fetch,
  ) {}
  async route(from: LatLng, to: LatLng): Promise<Route> {
    const u = new URL('https://maps.googleapis.com/maps/api/directions/json');
    u.searchParams.set('origin', `${from.lat},${from.lng}`);
    u.searchParams.set('destination', `${to.lat},${to.lng}`);
    u.searchParams.set('mode', 'driving');
    u.searchParams.set('departure_time', 'now');
    u.searchParams.set('region', 'ng');
    u.searchParams.set('key', this.key);
    try {
      const res = await this.fetcher(u.toString());
      const body = (await res.json()) as { status: string; routes?: { overview_polyline: { points: string }; legs: { duration?: { value: number }; duration_in_traffic?: { value: number }; distance?: { value: number } }[] }[] };
      const r = body.routes?.[0];
      if (body.status !== 'OK' || !r) throw new Error(body.status);
      const leg = r.legs[0];
      return { points: decodePolyline(r.overview_polyline.points), durationSec: leg?.duration_in_traffic?.value ?? leg?.duration?.value ?? null, meters: leg?.distance?.value ?? null, provider: 'google' };
    } catch {
      return new StraightLineMaps().route(from, to);
    }
  }
}
