import Constants from 'expo-constants';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export type PermState = 'granted' | 'denied' | 'undetermined';

const norm = (s: string): PermState => (s === 'granted' ? 'granted' : s === 'denied' ? 'denied' : 'undetermined');

// While Sleek is open, updates show as Sleek's own in-app banner, so the system one is skipped.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: true }),
});

let channelReady = false;
async function ensureChannel() {
  if (channelReady || Platform.OS !== 'android') return;
  channelReady = true;
  await Notifications.setNotificationChannelAsync('updates', { name: 'Job updates', importance: Notifications.AndroidImportance.HIGH, lightColor: '#0EA5E9' });
}

export async function notificationPermission(): Promise<PermState> {
  return norm((await Notifications.getPermissionsAsync()).status);
}

export async function requestNotifications(): Promise<PermState> {
  await ensureChannel();
  return norm((await Notifications.requestPermissionsAsync()).status);
}

export async function locationPermission(): Promise<PermState> {
  return norm((await Location.getForegroundPermissionsAsync()).status);
}

export async function requestLocation(): Promise<PermState> {
  return norm((await Location.requestForegroundPermissionsAsync()).status);
}

/** Show a notification on this phone now (used when Sleek is in the background). */
export async function showOnDevice(title: string, body: string, link?: string) {
  if ((await notificationPermission()) !== 'granted') return;
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({ content: { title, body, data: { link } }, trigger: Platform.OS === 'android' ? { channelId: 'updates' } : null });
}

/**
 * The Expo push token for this phone. The backend stores it against the signed-in
 * user and sends updates through Expo's push service when Sleek is closed.
 */
export async function pushToken(): Promise<string | null> {
  try {
    if ((await notificationPermission()) !== 'granted') return null;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return null;
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return null;
  }
}

/** Tapping a notification opens the screen it is about. */
export function onNotificationTap(open: (link: string) => void): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    const link = r.notification.request.content.data?.link;
    if (typeof link === 'string') open(link);
  });
  return () => sub.remove();
}
