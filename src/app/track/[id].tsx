import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BadgeRow } from '../../components/domain';
import { FadeIn, Pulse } from '../../components/kit';
import { LocationPrompt } from '../../components/PermissionSheets';
import { LiveMap } from '../../components/LiveMap';
import { ProviderPhoto, providerName } from '../../components/providers';
import { Button, EmptyState, Icon, Row, Screen, Txt } from '../../components/ui';
import { categoryName } from '../../data/categories';
import { canMarkEnRoute } from '../../domain/timeline';
import { liveView, phaseLabel, sharingActive, trackableJob, trackState } from '../../domain/tracking';
import { useShareLocation } from '../../services/shareLocation';
import { displayRating } from '../../domain/trust';
import { useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';

const STEPS = ['Paid', 'On the way', 'Arrived', 'Working'] as const;

/**
 * Live map for a booked job. Both the customer and the pro can open it. The pro's
 * live position is shared only from "I'm on my way" until the job starts.
 */
export default function Track() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useStore((s) => s.session.userId);
  // "/track/next" (the Live map shortcut) opens the job on the way, or the next paid booking.
  const job = useStore((s) => (id === 'next' ? trackableJob(s.jobs, userId) : s.jobs.find((j) => j.id === id)));
  const artisan = useStore((s) => s.artisans.find((a) => a.id === job?.artisanId));
  const customer = useStore((s) => s.customers.find((x) => x.id === job?.customerId));
  const session = useStore((s) => s.session);
  const markEnRoute = useStore((s) => s.markEnRoute);
  const shareLiveLocation = useStore((s) => s.shareLiveLocation);
  // The pro's phone sends its position while they're on the way (phones only).
  const sharing = useShareLocation(!!job && !!artisan && session.userId === job.artisanId && sharingActive(job), (p) => job && shareLiveLocation(job.id, p));
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!job || !artisan) {
    return (
      <Screen title="Live map">
        <EmptyState icon="map-outline" title="Nothing to track" body="Your live map shows up once a job is paid into Sleek Protect Pay. You’ll see your pro moving towards you when they’re on the way." />
      </Screen>
    );
  }
  const amPro = session.userId === job.artisanId;
  const st0 = trackState(job, artisan, job.address, now);
  const lv = liveView(job, artisan, st0.phase === 'waiting' ? 0 : st0.progress, now);
  // A fresh real position beats the estimate.
  const st = lv.isLive && (st0.phase === 'on_the_way' || st0.phase === 'arriving') ? { ...st0, km: lv.kmLeft, etaMin: lv.etaMin, phase: (lv.etaMin ?? 99) <= 3 ? ('arriving' as const) : ('on_the_way' as const) } : st0;
  const step = st.phase === 'waiting' ? 0 : st.phase === 'on_the_way' || st.phase === 'arriving' ? 1 : st.phase === 'arrived' ? 2 : st.phase === 'working' ? 3 : 3;
  const name = amPro ? customer?.name.split(' ')[0] ?? 'Customer' : providerName(artisan);
  const first = providerName(artisan).split(' ')[0];
  const headline =
    st.phase === 'waiting'
      ? amPro
        ? 'Tap “I’m on my way” when you leave'
        : `${first} hasn’t left yet`
      : st.phase === 'arrived'
        ? amPro
          ? 'You’ve arrived'
          : `${first} has arrived`
        : st.phase === 'working'
          ? 'Work in progress'
          : st.phase === 'ended'
            ? 'Tracking ended'
            : `${st.etaMin} min`;
  const openMaps = () => {
    const q = encodeURIComponent(`${job.address.line1}, ${job.address.area}, ${job.address.city}`);
    // Opens the Google Maps app if installed, otherwise Google Maps in the browser.
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${q}&travelmode=driving`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <LiveMap seed={job.id} progress={st.phase === 'waiting' ? 0 : st.progress} mover={providerName(artisan)} moverColor={artisan.avatarColor} moverIsMe={amPro} fromLabel={artisan.area} toLabel={amPro ? job.address.area : 'You'} height={520} from={lv.from} to={lv.to} position={lv.position} isLive={lv.isLive} />
      <SafeAreaView edges={['top']} style={{ position: 'absolute', left: 0, right: 0, top: 0 }}>
        <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.lg, paddingTop: space.sm }}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 }}>
            <Icon name="chevron-back" size={22} />
          </Pressable>
          {st.live ? (
            <Row gap={6} style={{ backgroundColor: c.card, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8, elevation: 3, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}>
              <Pulse>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#22C55E' }} />
              </Pulse>
              <Txt v="tiny" style={{ fontWeight: '700' }}>
                LIVE · {phaseLabel(st.phase).toUpperCase()}
              </Txt>
            </Row>
          ) : null}
          <View style={{ width: 42 }} />
        </Row>
      </SafeAreaView>

      <FadeIn style={{ flex: 1, marginTop: -28, backgroundColor: c.card, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, padding: space.lg, gap: space.md }}>
        <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, marginTop: -6 }} />
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Txt v="tiny" muted style={{ fontWeight: '700', letterSpacing: 0.6 }}>
              {st.phase === 'on_the_way' || st.phase === 'arriving' ? (amPro ? `ARRIVING AT ${name.toUpperCase()}’S IN` : `${first.toUpperCase()} ARRIVES IN`) : job.title.toUpperCase()}
            </Txt>
            <Txt v="h1">{headline}</Txt>
          </View>
          {st.km != null && st.live ? (
            <Txt v="bodyStrong" color={c.primary}>
              {st.km.toFixed(1)} km
            </Txt>
          ) : null}
        </Row>

        {/* Progress */}
        <Row gap={6}>
          {STEPS.map((s, i) => (
            <View key={s} style={{ flex: 1, gap: 4 }}>
              <View style={{ height: 4, borderRadius: 2, backgroundColor: i <= step ? c.primary : c.border }} />
              <Txt v="tiny" color={i <= step ? c.text : c.textMuted} style={{ fontWeight: i === step ? '700' : '500' }}>
                {s}
              </Txt>
            </View>
          ))}
        </Row>

        {/* Who */}
        <Row gap={space.md}>
          {amPro ? (
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.tints.sky.bg, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="home" size={22} color={c.tints.sky.fg} />
            </View>
          ) : (
            <ProviderPhoto a={artisan} style={{ width: 48, height: 48, borderRadius: 24 }} textSize={16} />
          )}
          <View style={{ flex: 1 }}>
            <Txt v="bodyStrong" numberOfLines={1}>
              {amPro ? `${job.address.line1}, ${job.address.area}` : name}
            </Txt>
            <Txt v="small" muted numberOfLines={1}>
              {amPro ? `${name} · ${job.title}` : `${categoryName(job.categoryId)} · ★ ${displayRating(artisan).toFixed(1)}`}
            </Txt>
          </View>
          <Pressable onPress={() => router.push({ pathname: '/chat/[id]', params: { id: job.id } })} accessibilityRole="button" accessibilityLabel="Chat" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="chatbubble-ellipses" size={20} color={c.primary} />
          </Pressable>
        </Row>
        {!amPro ? <BadgeRow artisan={artisan} limit={3} /> : null}
        {st.phase !== 'arrived' ? <LocationPrompt proName={providerName(artisan).split(' ')[0]} pro={amPro} /> : null}

        {amPro && st.phase === 'waiting' ? <Button title="I’m on my way" icon="navigate" disabled={!canMarkEnRoute(job, now)} onPress={() => markEnRoute(job.id)} /> : null}
        {amPro && st.live ? <Button variant="secondary" title="Directions in Google Maps" icon="navigate-outline" onPress={openMaps} /> : null}
        {!amPro && st.phase === 'arrived' ? <Button title="Open job" icon="briefcase-outline" onPress={() => router.push({ pathname: '/job/[id]', params: { id: job.id } })} /> : null}

        {amPro && sharing === 'on' ? (
          <Row gap={6}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#22C55E' }} />
            <Txt v="small" style={{ flex: 1 }}>
              Sharing your location with {name}
            </Txt>
          </Row>
        ) : null}
        {amPro && sharing === 'denied' ? (
          <Txt v="small" color={c.danger} style={{ flex: 1 }}>
            Allow location for Sleek so {name} can see you coming.
          </Txt>
        ) : null}
        <Row gap={6}>
          <Icon name="lock-closed" size={12} color={c.textMuted} />
          <Txt v="tiny" muted style={{ flex: 1 }}>
            Live location is shared only while the pro is on the way to this job. It stops when work starts.
          </Txt>
        </Row>
      </FadeIn>
    </View>
  );
}
