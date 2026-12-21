export interface LatLng {
  lat: number;
  lng: number;
}

export interface PinPickerProps {
  /** Where the map opens: the saved pin, or the middle of the area. */
  start: LatLng;
  /** The pin, or null until they place it. */
  value: LatLng | null;
  onChange: (p: LatLng) => void;
  height?: number;
}

const M_PER_DEG = 111_320;
/** Move a point by metres east (dx) and south (dy, screen-down). */
export const offsetBy = (p: LatLng, dxM: number, dyM: number): LatLng => ({ lat: p.lat - dyM / M_PER_DEG, lng: p.lng + dxM / (M_PER_DEG * Math.cos((p.lat * Math.PI) / 180)) });
/** Metres east and south of `from`. */
export const metresFrom = (from: LatLng, p: LatLng): [number, number] => [(p.lng - from.lng) * M_PER_DEG * Math.cos((from.lat * Math.PI) / 180), (from.lat - p.lat) * M_PER_DEG];
