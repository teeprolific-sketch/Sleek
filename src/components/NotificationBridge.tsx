import { router, usePathname } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AppNotification, NotificationCategory } from '../domain/types';
import { onNotificationTap, pushToken, showOnDevice } from '../services/permissions';
import { useStore } from '../store';
import { radius, space, useTheme } from '../theme';
import { LogoMark } from './Logo';
import { Icon, Txt } from './ui';

const ICON: Partial<Record<NotificationCategory, string>> = {
  messages: 'chatbubble-ellipses',
  price_offers: 'pricetag',
  escrow: 'shield-checkmark',
  payments: 'wallet',
  job_progress: 'navigate',
  proof: 'images',
  disputes: 'flag',
  safety: 'warning',
  reviews: 'star',
  orders: 'cube',
};

const isBackground = () => (Platform.OS === 'web' ? typeof document !== 'undefined' && document.visibilityState === 'hidden' : AppState.currentState !== 'active');

/**
 * Delivers every new update for the signed-in user:
 *  - Sleek open: a banner slides in at the top (tap to open the screen it's about);
 *  - Sleek in the background: a phone notification;
 *  - Sleek closed: the backend sends an Expo push to the token registered here.
 * What reaches the phone follows the user's notification settings and quiet hours.
 */
export function NotificationBridge() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const userId = useStore((s) => s.session.userId);
  const notifications = useStore((s) => s.notifications);
  const markRead = useStore((s) => s.markRead);
  const updateSettings = useStore((s) => s.updateSettings);
  const seen = useRef<Set<string> | null>(null);
  const seenFor = useRef<string | undefined>(undefined);
  const [shown, setShown] = useState<AppNotification | null>(null);
  const y = useRef(new Animated.Value(-160)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Taps on phone notifications open the right screen.
  useEffect(() => onNotificationTap((link) => router.push(link as never)), []);

  // Register this phone for push once notifications are allowed.
  useEffect(() => {
    if (!userId) return;
    pushToken().then((t) => {
      if (t && useStore.getState().settings.pushTokens?.[userId] !== t) updateSettings({ pushTokens: { ...useStore.getState().settings.pushTokens, [userId]: t } });
    });
  }, [userId, updateSettings]);

  const hide = () => {
    if (timer.current) clearTimeout(timer.current);
    Animated.timing(y, { toValue: -160, duration: 220, useNativeDriver: true }).start(() => setShown(null));
  };

  useEffect(() => {
    const mine = notifications.filter((n) => n.userId === userId);
    if (!seen.current || !userId || seenFor.current !== userId) {
      seenFor.current = userId;
      // First pass (or a new sign-in): everything already there counts as seen.
      seen.current = new Set(mine.map((n) => n.id));
      return;
    }
    const fresh = mine.filter((n) => !seen.current!.has(n.id));
    fresh.forEach((n) => seen.current!.add(n.id));
    const next = fresh.find((n) => !n.silent && !n.read);
    if (!next) return;
    if (isBackground()) {
      showOnDevice(next.title, next.body, next.link);
      return;
    }
    // Already looking at that chat or job: no banner needed.
    if (next.link && pathname === next.link) return;
    setShown(next);
    y.setValue(-160);
    Animated.spring(y, { toValue: 0, useNativeDriver: true, friction: 9, tension: 70 }).start();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(hide, 5000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifications, userId]);

  if (!shown) return null;
  const open = () => {
    markRead(shown.id);
    hide();
    if (shown.link) router.push(shown.link as never);
  };
  const icon = ICON[shown.category ?? 'system'];

  return (
    <Animated.View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + space.sm, left: space.md, right: space.md, transform: [{ translateY: y }], zIndex: 1000 }}>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${shown.title}. ${shown.body}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: c.card, borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, paddingVertical: 12, paddingHorizontal: 14, shadowColor: '#0B1220', shadowOpacity: 0.16, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 10 }}
      >
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#0B1220', alignItems: 'center', justifyContent: 'center' }}>
          {icon ? <Icon name={icon} size={19} color="#7DD3FC" /> : <LogoMark size={22} />}
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Txt v="tiny" muted style={{ fontWeight: '700', letterSpacing: 0.4 }}>
              SLEEK
            </Txt>
            <Txt v="tiny" muted>
              · now
            </Txt>
          </View>
          <Txt v="bodyStrong" numberOfLines={1}>
            {shown.title}
          </Txt>
          <Txt v="small" muted numberOfLines={2}>
            {shown.body}
          </Txt>
        </View>
        <Pressable onPress={hide} accessibilityRole="button" accessibilityLabel="Dismiss" hitSlop={10}>
          <Icon name="close" size={16} color={c.textMuted} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}
