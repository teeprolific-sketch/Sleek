/** Web version: the browser's notification and location permissions. */
export type PermState = 'granted' | 'denied' | 'undetermined';

const hasNotif = () => typeof window !== 'undefined' && 'Notification' in window;

export async function notificationPermission(): Promise<PermState> {
  if (!hasNotif()) return 'denied';
  const p = window.Notification.permission;
  return p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : 'undetermined';
}

export async function requestNotifications(): Promise<PermState> {
  if (!hasNotif()) return 'denied';
  try {
    const p = await window.Notification.requestPermission();
    return p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : 'undetermined';
  } catch {
    return 'denied';
  }
}

export async function locationPermission(): Promise<PermState> {
  try {
    const r = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    return r?.state === 'granted' ? 'granted' : r?.state === 'denied' ? 'denied' : 'undetermined';
  } catch {
    return 'undetermined';
  }
}

export function requestLocation(): Promise<PermState> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve('denied');
    navigator.geolocation.getCurrentPosition(
      () => resolve('granted'),
      (e) => resolve(e.code === e.PERMISSION_DENIED ? 'denied' : 'granted'),
      { timeout: 10_000, maximumAge: 60_000 },
    );
  });
}

export async function showOnDevice(title: string, body: string, link?: string) {
  if ((await notificationPermission()) !== 'granted') return;
  try {
    const n = new window.Notification(title, { body, tag: link });
    n.onclick = () => {
      window.focus();
      if (link) window.location.assign(link);
    };
  } catch {
    /* some browsers only allow notifications from a service worker */
  }
}

export async function pushToken(): Promise<string | null> {
  return null;
}

export function onNotificationTap(_open: (link: string) => void): () => void {
  return () => undefined;
}
