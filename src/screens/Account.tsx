import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { confirmAction, showMessage } from '../components/domain';
import { Logo } from '../components/Logo';
import { ThemePicker } from '../components/ThemePicker';
import { useT } from '../i18n';
import { Avatar, Card, ListItem, Row, Screen, Section, Txt } from '../components/ui';
import { useCurrentUser, useStore, useUnreadCount } from '../store';
import { space } from '../theme';
import { maskPhone } from '../utils/format';

/** Profile & settings shared by every role, with role-specific sections passed in. */
export default function Account({ children }: { children?: React.ReactNode }) {
  const user = useCurrentUser();
  const signOut = useStore((s) => s.signOut);
  const startDelivering = useStore((s) => s.startDelivering);
  const backToAccount = useStore((s) => s.backToAccount);
  const unread = useUnreadCount();
  const t = useT();
  const lang = useStore((s) => s.settings.language ?? 'en');
  if (!user) return null;
  const display = user.role === 'artisan' ? user.businessName ?? user.name : user.role === 'seller' ? user.businessName : user.name;
  const isRider = user.role === 'rider';
  const sub =
    user.role === 'artisan'
      ? `${user.accountType === 'individual' ? 'Artisan' : user.accountType === 'team' ? 'Team account' : 'Agency / enterprise'} · ${user.area}, ${user.city}`
      : user.role === 'seller'
        ? `Sleek Services seller · ${user.area}, ${user.city}`
        : isRider
        ? `Sleek Services delivery · ${user.area}, ${user.city}`
        : user.role === 'customer'
          ? `${user.area}, ${user.city}`
          : '';
  const worker = user.role === 'customer' || user.role === 'artisan';

  return (
    <Screen title="Profile" {...(user.role === 'customer' ? { backTo: '/home' } : user.role === 'artisan' ? { backTo: '/dashboard' } : { back: false })}>
      <Card>
        <Row gap={space.md}>
          <Avatar name={display} color={user.role === 'artisan' || user.role === 'seller' || user.role === 'rider' ? user.avatarColor : undefined} size={60} />
          <View style={{ flex: 1 }}>
            <Txt v="h2">{display}</Txt>
            <Txt v="small" muted>
              {sub}
            </Txt>
            <Txt v="small" muted>
              {maskPhone(user.phone)} · private
            </Txt>
          </View>
        </Row>
      </Card>

      <Section title="Appearance">
        <ThemePicker />
      </Section>

      {children}

      <Section title="General">
        <ListItem icon="notifications-outline" title="Notifications" subtitle={unread ? `${unread} unread` : 'All caught up'} onPress={() => router.push('/notifications')} />
        <ListItem icon="notifications-off-outline" title={t('settings.notifications')} subtitle="Choose what reaches your phone, quiet hours" onPress={() => router.push('/notification-settings')} />
        <ListItem icon="language-outline" title={t('settings.language')} subtitle={lang === 'pcm' ? 'Naija (Pidgin)' : 'English'} onPress={() => router.push('/settings')} />
        <ListItem icon="chatbubbles-outline" title="Support" subtitle="Chat with a real person at Sleek" onPress={() => router.push('/support')} />
        {worker ? <ListItem icon="time-outline" title="Job history" subtitle="Completed, cancelled and disputed jobs" onPress={() => router.push('/history')} /> : null}
        {worker ? <ListItem icon="flag-outline" title={t('dispute.centre')} subtitle="Open, follow and read decisions" onPress={() => router.push('/disputes')} /> : null}
        {user.role === 'customer' && user.accountKind === 'family' ? <ListItem icon="home-outline" title="Family" subtitle={`${user.family?.length ?? 0} of 30 members`} onPress={() => router.push('/family')} /> : null}
        {user.role === 'customer' || user.role === 'artisan' ? <ListItem icon="storefront-outline" title="My shop on Sleek Services" subtitle="Sell or rent anything" onPress={() => router.push('/seller')} /> : null}
        {user.role === 'customer' || user.role === 'artisan' ? (
          <ListItem
            icon="bicycle-outline"
            title="Deliver with Sleek"
            subtitle="Deliver Sleek Services orders and earn"
            onPress={() => {
              const r = startDelivering();
              if (!r.ok) return showMessage('Can’t start delivering', r.error);
              router.replace('/');
            }}
          />
        ) : null}
        {isRider && user.ownerId ? (
          <ListItem
            icon="swap-horizontal-outline"
            title="Back to my Sleek account"
            subtitle="Book artisans, shop and more"
            onPress={() => {
              backToAccount();
              router.replace('/');
            }}
          />
        ) : null}
        {user.role === 'artisan' ? <ListItem icon="bag-handle-outline" title="Sleek Services" subtitle="Buy or rent tools and materials" onPress={() => router.push('/services-shop')} /> : null}
        {user.role === 'customer' || user.role === 'artisan' ? <ListItem icon="receipt-outline" title="Sleek Services orders" subtitle="Track deliveries with your Sleek rider" onPress={() => router.push('/orders')} /> : null}
        {worker ? <ListItem icon="gift-outline" title="Refer & earn" subtitle="Invite friends and artisans" onPress={() => router.push('/referrals')} /> : null}
        {user.role === 'customer' ? <ListItem icon="sparkles-outline" title="Ugent" subtitle="Coming soon" onPress={() => router.push('/ugent')} /> : null}
        <ListItem icon="key-outline" title="Sign-in methods" subtitle="Phone, Google, Apple or email" onPress={() => router.push('/sign-in-methods')} />
        <ListItem icon="settings-outline" title="Settings & privacy" onPress={() => router.push('/settings')} />
        <ListItem icon="reader-outline" title="Terms and Conditions" subtitle="The rules for everyone on Sleek" onPress={() => router.push({ pathname: '/policies/[id]', params: { id: 'terms' } })} />
        <ListItem icon="document-text-outline" title="Policies & rules" subtitle="Privacy, your account terms, fees, Sleek Protect Pay and penalties" onPress={() => router.push('/policies')} />
        <ListItem icon="shield-checkmark-outline" title="Help & Safety Centre" subtitle="Safety tools, rules, trusted contact" onPress={() => router.push('/trust-safety')} />
        <ListItem icon="help-circle-outline" title="Help & Support" onPress={() => router.push('/help')} />
        <ListItem
          icon="log-out-outline"
          title="Sign out"
          danger
          onPress={() =>
            confirmAction('Sign out?', 'You can sign back in with your phone number.', 'Sign out', () => {
              signOut();
              router.replace('/auth/sign-in');
            })
          }
        />
      </Section>
      <View style={{ alignItems: 'center', marginTop: space.xl, gap: 6 }}>
        <Logo height={24} />
        <Txt v="small" muted center>
          by Me AI · v1.0.0
        </Txt>
      </View>
    </Screen>
  );
}
