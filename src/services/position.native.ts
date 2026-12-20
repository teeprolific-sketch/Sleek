import * as Location from 'expo-location';

/** The phone's current position (asks for location permission), or null if refused. */
export async function currentPosition(): Promise<{ lat: number; lng: number; mocked?: boolean } | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    // Android reports when a fake-location app supplied the position.
    return { lat: p.coords.latitude, lng: p.coords.longitude, mocked: p.mocked === true };
  } catch {
    return null;
  }
}
