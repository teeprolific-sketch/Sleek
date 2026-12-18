import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';

export type ShareStatus = 'off' | 'on' | 'denied';

/**
 * While `active` (the pro is on the way to a paid job and this screen is open),
 * watch the phone's position and pass it on every ~10 s / 30 m. Foreground only:
 * nothing is tracked once the pro leaves the screen or the job starts.
 */
export function useShareLocation(active: boolean, onPosition: (p: { lat: number; lng: number; heading?: number }) => void): ShareStatus {
  const [status, setStatus] = useState<ShareStatus>('off');
  const cb = useRef(onPosition);
  cb.current = onPosition;

  useEffect(() => {
    if (!active) {
      setStatus('off');
      return;
    }
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (!perm.granted) return setStatus('denied');
      sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, timeInterval: 10_000, distanceInterval: 30 }, (loc) => {
        const h = loc.coords.heading;
        cb.current({ lat: loc.coords.latitude, lng: loc.coords.longitude, heading: h != null && h >= 0 ? h : undefined });
      });
      if (cancelled) sub.remove();
      else setStatus('on');
    })().catch(() => !cancelled && setStatus('denied'));
    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [active]);

  return status;
}
