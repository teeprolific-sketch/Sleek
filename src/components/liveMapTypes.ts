import type { LatLng } from '../domain/tracking';

export interface LiveMapProps {
  /** Job id: picks a stable route shape for the drawn map. */
  seed: string;
  /** 0..1 along the route (used when there is no live position). */
  progress: number;
  mover: string;
  moverColor: string;
  fromLabel: string;
  toLabel: string;
  moverIsMe?: boolean;
  height?: number;
  /** Real coordinates (phones draw a real map when these are known). */
  from?: LatLng | null;
  to?: LatLng | null;
  /** Where the pro is now: their live position, or an estimate along the route. */
  position?: LatLng | null;
  /** The position came from the pro's phone (not an estimate). */
  isLive?: boolean;
}
