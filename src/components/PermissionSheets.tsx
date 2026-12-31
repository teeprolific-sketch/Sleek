import { usePathname } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { locationPermission, notificationPermission, type PermState, requestLocation, requestNotifications } from '../services/permissions';
import { useStore } from '../store';
import { radius, space, useSheet, useTheme } from '../theme';
import { Gradient } from './kit';
import { LogoMark } from './Logo';
import { Button, Icon, Txt } from './ui';

const INK = '#0B1220';

function PermRow({ icon, title, body, state, onAllow, busy }: { icon: string; title: string; body: string; state: PermState; onAllow: () => void; busy: boolean }) {
  const { c } = useTheme();
  const on = state === 'granted';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={21} color={c.text} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt v="bodyStrong">{title}</Txt>
        <Txt v="small" muted>
          {body}
        </Txt>
      </View>
      <Pressable
        onPress={onAllow}
        disabled={on || busy}
        accessibilityRole="button"
        accessibilityLabel={on ? `${title} on` : `Allow ${title.toLowerCase()}`}
        style={{ minWidth: 74, height: 34, borderRadius: radius.pill, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4, backgroundColor: on ? c.successSoft : state === 'denied' ? c.neutralSoft : INK }}
      >
        {busy ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : on ? (
          <>
            <Icon name="checkmark" size={15} color={c.success} />
            <Txt v="small" color={c.success} style={{ fontWeight: '700' }}>
              On
            </Txt>
          </>
        ) : (
          <Txt v="small" color={state === 'denied' ? c.textMuted : '#FFFFFF'} style={{ fontWeight: '700' }}>
            {state === 'denied' ? 'In settings' : 'Allow'}
          </Txt>
        )}
      </Pressable>
    </View>
  );
}

/**
 * Shown once per person on this phone, right after onboarding: the two permissions
 * Sleek actually needs. Nothing to connect. Camera and microphone are asked only
 * when someone first takes a photo or records a voice note.
 */
export function WelcomePermissions() {
  const { c } = useTheme();
  const sheet = useSheet();
  const pathname = usePathname();
  const session = useStore((s) => s.session);
  const welcomed = useStore((s) => s.settings.welcomed);
  const updateSettings = useStore((s) => s.updateSettings);
  const name = useStore((s) => (s.session.role === 'artisan' ? s.artisans : s.customers).find((u) => u.id === s.session.userId)?.name);
  const [notif, setNotif] = useState<PermState>('undetermined');
  const [loc, setLoc] = useState<PermState>('undetermined');
  const [busy, setBusy] = useState<'n' | 'l' | null>(null);

  const role = session.role;
  const home = pathname === '/home' || pathname === '/dashboard';
  const show = !!session.userId && (role === 'customer' || role === 'artisan') && home && !(welcomed ?? []).includes(session.userId);

  useEffect(() => {
    if (!show) return;
    notificationPermission().then(setNotif);
    locationPermission().then(setLoc);
  }, [show]);

  if (!show) return null;
  const done = () => updateSettings({ welcomed: [...(welcomed ?? []), session.userId!] });
  const askN = async () => {
    setBusy('n');
    setNotif(await requestNotifications());
    setBusy(null);
  };
  const askL = async () => {
    setBusy('l');
    setLoc(await requestLocation());
    setBusy(null);
  };
  const allowBoth = async () => {
    if (notif === 'undetermined') await askN();
    if (loc === 'undetermined') await askL();
    done();
  };
  const allSet = notif !== 'undetermined' && loc !== 'undetermined';
  const pro = role === 'artisan';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={done}>
      <View style={[{ flex: 1, backgroundColor: 'rgba(6,10,20,0.55)' }, sheet.backdrop]}>
        <SafeAreaView edges={['bottom']} style={[{ backgroundColor: c.card, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, overflow: 'hidden' }, sheet.panel]}>
          <View style={{ height: 148, justifyContent: 'flex-end', padding: space.lg, overflow: 'hidden' }}>
            <Gradient colors={['#111827', INK, '#0B2A55']} angle={160} />
            <View style={{ position: 'absolute', right: -30, top: -40, width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(14,165,233,0.16)' }} />
            <View style={{ position: 'absolute', right: 26, top: 22, opacity: 0.95 }}>
              <LogoMark size={46} />
            </View>
            <Txt v="tiny" color="#7DD3FC" style={{ fontWeight: '700', letterSpacing: 1.2 }}>
              WELCOME TO SLEEK
            </Txt>
            <Txt v="h2" color="#FFFFFF" style={{ marginTop: 4 }}>
              {name ? `You’re in, ${name.split(' ')[0]}` : 'You’re in'}
            </Txt>
            <Txt v="small" color="#AFC3DC" style={{ marginTop: 2 }}>
              Two quick settings and you’re ready.
            </Txt>
          </View>
          <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm }}>
            <PermRow icon="notifications-outline" title="Notifications" body={pro ? 'New requests, messages and payments' : 'Job updates, messages and payments'} state={notif} busy={busy === 'n'} onAllow={askN} />
            <View style={{ height: 1, backgroundColor: c.border }} />
            <PermRow icon="navigate-outline" title="Location" body={pro ? 'Shared only while you’re on the way to a job' : 'See your pro on the map as they come'} state={loc} busy={busy === 'l'} onAllow={askL} />
            <Txt v="tiny" muted style={{ marginTop: space.xs }}>
              Camera and microphone are asked for only when you use them.
            </Txt>
          </View>
          <View style={{ padding: space.lg, gap: space.sm }}>
            <Button title={allSet ? 'Done' : 'Allow both'} onPress={allSet ? done : allowBoth} />
            {!allSet ? (
              <Pressable onPress={done} accessibilityRole="button" style={{ alignSelf: 'center', padding: 6 }}>
                <Txt v="small" muted style={{ fontWeight: '600' }}>
                  Not now
                </Txt>
              </Pressable>
            ) : null}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

/**
 * On the live map: a short card asking for location the first time, so the map
 * can show where you are next to your pro. Answered once per phone.
 */
export function LocationPrompt({ proName, pro }: { proName: string; pro: boolean }) {
  const { c } = useTheme();
  const asked = useStore((s) => s.settings.locationAsked);
  const updateSettings = useStore((s) => s.updateSettings);
  const [state, setState] = useState<PermState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!asked) locationPermission().then(setState);
  }, [asked]);

  if (asked || state === null || state === 'granted') return null;
  const close = () => updateSettings({ locationAsked: true });
  const allow = async () => {
    setBusy(true);
    await requestLocation();
    setBusy(false);
    close();
  };
  return (
    <View style={{ backgroundColor: c.card, borderRadius: radius.xl, padding: space.md, borderWidth: 1, borderColor: c.border, gap: space.sm, shadowColor: INK, shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}>
      <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
        <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: INK, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="navigate" size={19} color="#7DD3FC" />
        </View>
        <View style={{ flex: 1 }}>
          <Txt v="bodyStrong">{pro ? 'Turn on location' : `See you and ${proName} on the map`}</Txt>
          <Txt v="small" muted>
            {pro ? 'So your customer sees you coming. Only while you’re on the way.' : 'Turn on location for exact arrival times.'}
          </Txt>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Button small variant="secondary" title="Not now" onPress={close} />
        </View>
        <View style={{ flex: 1 }}>
          <Button small title="Turn on" icon="navigate-outline" loading={busy} onPress={allow} />
        </View>
      </View>
    </View>
  );
}
