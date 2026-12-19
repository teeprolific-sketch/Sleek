import React, { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { confirmAction, showMessage } from '../components/domain';
import { Card, Icon, Row, Screen, Txt } from '../components/ui';
import type { AuthProvider } from '../domain/types';
import { useCurrentUser, useStore } from '../store';
import { radius, space, useTheme } from '../theme';
import { maskPhone } from '../utils/format';

const METHODS: { id: Exclude<AuthProvider, 'phone'>; label: string; icon: string }[] = [
  { id: 'google', label: 'Google', icon: 'logo-google' },
  { id: 'apple', label: 'Apple', icon: 'logo-apple' },
  { id: 'email', label: 'Email', icon: 'mail-outline' },
];

/**
 * The only accounts someone links to Sleek: ways to sign in. Sleek's own services
 * (payments, identity checks, SMS, maps) run behind the scenes and need nothing from users.
 */
export default function SignInMethods() {
  const { c } = useTheme();
  const user = useCurrentUser();
  const linked = useStore((s) => s.settings.linkedSignIns?.[s.session.userId ?? '']);
  const updateSettings = useStore((s) => s.updateSettings);
  const [busy, setBusy] = useState<string | null>(null);
  if (!user) return null;
  const main = 'authProvider' in user ? user.authProvider : undefined;
  const mine = new Set<AuthProvider>([...(linked ?? []), ...(main && main !== 'phone' ? [main] : [])]);
  const save = (list: AuthProvider[]) => updateSettings({ linkedSignIns: { ...useStore.getState().settings.linkedSignIns, [user.id]: list } });

  const toggle = (id: Exclude<AuthProvider, 'phone'>, label: string) => {
    if (mine.has(id)) {
      if (main === id) return showMessage('Your main sign-in', `You signed up with ${label}, so it stays linked.`);
      return confirmAction(`Unlink ${label}?`, 'You can still sign in with your phone number.', 'Unlink', () => save([...mine].filter((x) => x !== id && x !== 'phone')));
    }
    setBusy(id);
    // Production: the provider's own sign-in screen opens here (Google / Apple / email code).
    setTimeout(() => {
      save([...[...mine].filter((x) => x !== 'phone'), id]);
      setBusy(null);
      showMessage(`${label} linked`, `You can now sign in with ${label}.`);
    }, 600);
  };

  return (
    <Screen title="Sign-in methods">
      <Card>
        <Row gap={space.md}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="call-outline" size={19} color={c.text} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt v="bodyStrong">Phone number</Txt>
            <Txt v="small" muted>
              {maskPhone(user.phone)} · always on
            </Txt>
          </View>
          <Icon name="checkmark-circle" size={20} color={c.success} />
        </Row>
      </Card>
      <Card style={{ marginTop: space.md, paddingVertical: 4 }}>
        {METHODS.filter((m) => m.id !== 'apple' || Platform.OS !== 'android').map((m, i) => {
          const on = mine.has(m.id);
          return (
            <Row key={m.id} gap={space.md} style={{ paddingVertical: space.md, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={m.icon} size={19} color={c.text} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt v="bodyStrong">{m.label}</Txt>
                <Txt v="small" muted>
                  {on ? 'Linked' : 'Not linked'}
                </Txt>
              </View>
              <Pressable onPress={() => toggle(m.id, m.label)} accessibilityRole="button" accessibilityLabel={on ? `Unlink ${m.label}` : `Link ${m.label}`} style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? c.border : c.primary }}>
                <Txt v="small" color={on ? c.textMuted : c.primary} style={{ fontWeight: '700' }}>
                  {busy === m.id ? 'Linking…' : on ? 'Unlink' : 'Link'}
                </Txt>
              </Pressable>
            </Row>
          );
        })}
      </Card>
      <Txt v="small" muted style={{ marginTop: space.md }}>
        Payments, ID checks and maps work in the background. There’s nothing else to connect.
      </Txt>
    </Screen>
  );
}
