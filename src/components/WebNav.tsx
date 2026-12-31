import { router, usePathname } from 'expo-router';
import React from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useT } from '../i18n';
import { useStore, useUnreadCount } from '../store';
import { PAGE_MAX, radius, space, useTheme } from '../theme';
import { Logo } from './Logo';
import { Icon, IconButton, Txt } from './ui';

interface NavLink {
  to: string;
  label: string;
  icon: string;
  badge?: number;
}

/**
 * The web app's top navigation bar (wide screens only; phones keep the bottom
 * tabs). Sleek logo on the left, the main sections in the middle, notifications
 * and "by Me AI" on the right. It stays on every page, so detail pages are one
 * click from anywhere.
 */
export function WebNav() {
  const { c } = useTheme();
  const t = useT();
  const path = usePathname();
  const session = useStore((s) => s.session);
  const activePro = useStore((s) => !!s.artisans.find((a) => a.id === s.session.userId)?.activatedAt);
  const pendingCustomer = useStore((s) => s.jobs.filter((j) => j.customerId === s.session.userId && (j.status === 'proof_submitted' || j.status === 'price_agreed')).length);
  const requests = useStore((s) => s.jobs.filter((j) => j.artisanId === s.session.userId && j.status === 'requested').length);
  const unread = useUnreadCount();

  const links: NavLink[] =
    session.role === 'customer'
      ? [
          { to: '/home', label: t('tab.home'), icon: 'home' },
          {
            to: '/jobs',
            label: t('tab.jobs'),
            icon: 'briefcase',
            badge: pendingCustomer,
          },
          { to: '/services', label: t('tab.services'), icon: 'cube' },
          { to: '/inbox', label: t('tab.chats'), icon: 'chatbubbles' },
          { to: '/profile', label: t('tab.profile'), icon: 'person' },
        ]
      : session.role === 'artisan' && activePro
        ? [
            { to: '/dashboard', label: t('tab.dashboard'), icon: 'grid' },
            {
              to: '/requests',
              label: t('tab.artisanJobs'),
              icon: 'briefcase',
              badge: requests,
            },
            { to: '/schedule', label: t('tab.schedule'), icon: 'calendar' },
            { to: '/earnings', label: t('tab.earnings'), icon: 'wallet' },
            { to: '/workspace', label: t('tab.profile'), icon: 'person' },
          ]
        : [];

  return (
    <View
      style={{
        backgroundColor: c.card,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
      }}
    >
      <View
        style={{
          width: '100%',
          maxWidth: PAGE_MAX,
          alignSelf: 'center',
          height: 64,
          paddingHorizontal: space.xl,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.xl,
        }}
      >
        <Pressable onPress={() => router.navigate('/')} accessibilityRole="link" accessibilityLabel="Sleek home">
          <Logo height={28} />
        </Pressable>
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            justifyContent: 'center',
            gap: 4,
          }}
          accessibilityRole="tablist"
        >
          {links.map((l) => {
            const on = path === l.to || path.startsWith(`${l.to}/`);
            return (
              <Pressable
                key={l.to}
                onPress={() => router.navigate(l.to as never)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={(state) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 7,
                  paddingHorizontal: 14,
                  height: 38,
                  borderRadius: radius.pill,
                  backgroundColor: on ? c.primarySoft : (state as { hovered?: boolean }).hovered ? c.surface : 'transparent',
                })}
              >
                <Icon name={on ? l.icon : `${l.icon}-outline`} size={17} color={on ? c.primaryStrong : c.textMuted} />
                <Txt v="small" color={on ? c.primaryStrong : c.text} style={{ fontWeight: on ? '700' : '600' }}>
                  {l.label}
                </Txt>
                {l.badge ? (
                  <View
                    style={{
                      minWidth: 18,
                      height: 18,
                      borderRadius: 9,
                      paddingHorizontal: 5,
                      backgroundColor: c.danger,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Txt v="tiny" color="#FFFFFF">
                      {l.badge > 9 ? '9+' : String(l.badge)}
                    </Txt>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          {session.role ? <IconButton icon="notifications-outline" label="Notifications" badge={unread} onPress={() => router.push('/notifications')} /> : null}
          <Txt
            v="small"
            color={c.textMuted}
            style={{
              fontFamily: Platform.OS === 'web' ? 'Georgia, "Times New Roman", serif' : undefined,
              fontStyle: 'italic',
              fontWeight: '600',
              fontSize: 14,
            }}
          >
            by Me AI
          </Txt>
        </View>
      </View>
    </View>
  );
}
