/**
 * Web preview: no live sharing (the demo moves the pro along the route instead).
 * Phones use shareLocation.native.ts.
 */
export type ShareStatus = 'off' | 'on' | 'denied';

export function useShareLocation(_active: boolean, _onPosition: (p: { lat: number; lng: number; heading?: number }) => void): ShareStatus {
  return 'off';
}
