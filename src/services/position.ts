/** Web: the browser's current position, or null if it's blocked or unavailable. Phones use position.native.ts. */
export function currentPosition(): Promise<{ lat: number; lng: number; mocked?: boolean } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 },
    );
  });
}
