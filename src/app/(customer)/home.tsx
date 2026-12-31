import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { WebFooter } from '../../components/WebFooter';
import { Expandable, FadeIn, Gradient, Grid, Photo, PhotoTile, PressScale, Pulse, Rail, RailHeader, TintIcon } from '../../components/kit';
import { JobCard } from '../../components/domain';
import { ProviderPhoto, ProviderRow, providerName } from '../../components/providers';
import { Slideshow } from '../../components/Slideshow';
import { Icon, IconButton, Row, Screen, Txt } from '../../components/ui';
import { approvedTrades, listedProviders } from '../../domain/directory';
import { canWork } from '../../domain/activation';
import { customerNeedsFaceCheck } from '../../domain/starter';
import { displayRating } from '../../domain/trust';
import type { Artisan, Job } from '../../domain/types';
import { HERO_SLIDES, PACKAGES, POPULAR_SERVICES } from '../../data/showcase';
import { useT } from '../../i18n';
import { useMyCustomer, useStore, useUnreadCount } from '../../store';
import { radius, space, useTheme, useWide } from '../../theme';
import { naira } from '../../utils/format';

const QUICK = [
  { label: 'Favourites', icon: 'heart-outline', tint: 'rose' as const, to: '/favourites' },
  { label: 'Live map', icon: 'map-outline', tint: 'sky' as const, to: '/track/next' },
  { label: 'Shop', icon: 'bag-handle-outline', tint: 'teal' as const, to: '/services-shop' },
  { label: 'Refer & earn', icon: 'cash-outline', tint: 'green' as const, to: '/referrals' },
];

/** Four real trades at work for the All artisans card: electrician, barber, chef, cleaner. */
const MOSAIC = [
  { k: 'pro.art_emeka', icon: 'flash-outline' },
  { k: 'svc.hair', icon: 'cut-outline' },
  { k: 'pro.art_bayo', icon: 'restaurant-outline' },
  { k: 'pro.art_grace', icon: 'sparkles-outline' },
];

type Kind = Artisan['accountType'];
const TOP_TABS: { k: Kind; label: string }[] = [
  { k: 'individual', label: 'Artisans' },
  { k: 'team', label: 'Teams' },
  { k: 'agency', label: 'Agencies' },
];

/** Best first: rating weighted by finished jobs. Providers who can take work now, with a trade. */
function topOf(all: Artisan[], jobs: Job[], kind: Kind, n = 8) {
  return all
    .filter((a) => a.accountType === kind && !a.suspended && canWork(a, jobs) && approvedTrades(a).length > 0)
    .sort((x, y) => displayRating(y) * Math.log(2 + y.stats.completedJobs) - displayRating(x) * Math.log(2 + x.stats.completedJobs))
    .slice(0, n);
}

export default function CustomerHome() {
  const { c } = useTheme();
  const t = useT();
  const me = useMyCustomer();
  const artisans = useStore((s) => s.artisans);
  const jobs = useStore((s) => s.jobs);
  const unread = useUnreadCount();
  const [topKind, setTopKind] = useState<Kind>('individual');
  // Web app on a wide screen: two-column hero, bigger grids (phones keep the one-column app).
  const wide = useWide();
  const perRow = wide ? 6 : 3;

  const attention = useMemo(
    () => jobs.filter((j) => j.customerId === me?.id && ['proof_submitted', 'price_agreed', 'requested', 'funded', 'in_progress', 'disputed'].includes(j.status)).slice(0, 2),
    [jobs, me?.id],
  );
  const saved = useMemo(() => artisans.filter((a) => me?.favourites?.includes(a.id)), [artisans, me?.favourites]);
  const top = useMemo(() => topOf(artisans, jobs, topKind), [artisans, jobs, topKind]);
  const listed = useMemo(() => listedProviders(artisans, jobs), [artisans, jobs]);
  const tradeCount = useMemo(() => new Set(listed.flatMap((a) => approvedTrades(a))).size, [listed]);
  // Face check: done when they join, before the first booking.
  const needsFace = me ? customerNeedsFaceCheck(me) : false;

  const hour = new Date().getHours();
  const greet = hour < 12 ? t('home.morning') : hour < 17 ? t('home.afternoon') : t('home.evening');

  // Greeting and search; then the slideshow; then Go live and quick actions.
  const introTop = (
    <>
        {/* Header */}
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Txt v="small" muted>
              {greet}
            </Txt>
            <Txt v="h1">{me?.name.split(' ')[0] ?? 'there'}</Txt>
          </View>
          <Pressable onPress={() => router.push('/guarantee')} accessibilityRole="button" accessibilityLabel="How Sleek protects you" style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: c.tints.green.bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6, marginRight: space.sm }}>
            <Icon name="shield-checkmark" size={14} color={c.tints.green.fg} />
            <Txt v="tiny" color={c.tints.green.fg}>
              Protected
            </Txt>
          </Pressable>
          {wide ? null : <IconButton icon="notifications-outline" label="Notifications" badge={unread} onPress={() => router.push('/notifications')} />}
        </Row>

        {/* Search */}
        <Pressable onPress={() => router.push('/search')} accessibilityRole="search" style={{ marginTop: space.md, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, borderRadius: radius.pill, paddingHorizontal: space.md, height: 48 }}>
          <Icon name="search-outline" size={18} color={c.textMuted} />
          <Txt muted style={{ flex: 1 }} numberOfLines={1}>
            {t('home.searchPlaceholder')}
          </Txt>
          <Pressable onPress={() => router.push('/go-live')} accessibilityRole="button" accessibilityLabel="Say what you need" hitSlop={6} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="mic" size={16} color="#FFFFFF" />
          </Pressable>
        </Pressable>
    </>
  );
  const slideshow = (
    <FadeIn delay={60} style={wide ? { flex: 1.25 } : { marginTop: space.md }}>
      <Slideshow slides={HERO_SLIDES} height={wide ? 420 : 230} />
    </FadeIn>
  );
  const introBottom = (
    <>
        {/* Find + emergency */}
        <Row gap={space.sm} style={{ marginTop: space.md }}>
          <PressScale onPress={() => router.push('/go-live')} label="Go live: say what you need" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: c.heroBg, borderRadius: radius.pill, paddingVertical: 12 }}>
            <Pulse>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#F87171' }} />
            </Pulse>
            <Icon name="mic" size={15} color="#FFFFFF" />
            <Txt v="small" color="#FFFFFF" style={{ fontWeight: '700' }}>
              Go live
            </Txt>
          </PressScale>
          <PressScale onPress={() => router.push('/match')} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: c.tints.coral.bg, borderRadius: radius.pill, paddingVertical: 12 }}>
            <Icon name="moon-outline" size={15} color={c.tints.coral.fg} />
            <Txt v="small" color={c.tints.coral.fg} style={{ fontWeight: '700' }}>
              Emergency & night
            </Txt>
          </PressScale>
        </Row>

        {/* Quick actions */}
        <Row style={{ marginTop: space.lg, justifyContent: 'space-between' }}>
          {QUICK.map((x) => (
            <PressScale key={x.label} onPress={() => router.push(x.to as never)} label={x.label} style={{ alignItems: 'center', width: 76 }}>
              <TintIcon name={x.icon} tint={x.tint} size={48} />
              <Txt v="tiny" center style={{ marginTop: 6, fontWeight: '600' }} numberOfLines={1}>
                {x.label}
              </Txt>
            </PressScale>
          ))}
        </Row>
    </>
  );

  return (
    <Screen back={false} width="page">
      {wide ? (
        // Web, wide window: a headline and a big search on the left, the slideshow on the right.
        <View style={{ flexDirection: 'row', gap: 40, alignItems: 'stretch', paddingTop: space.md }}>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Row gap={space.sm}>
              <Txt muted style={{ fontSize: 15 }}>
                {greet} {me?.name.split(' ')[0] ?? 'there'}
              </Txt>
              <Pressable onPress={() => router.push('/guarantee')} accessibilityRole="button" accessibilityLabel="How Sleek protects you" style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: c.tints.green.bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
                <Icon name="shield-checkmark" size={13} color={c.tints.green.fg} />
                <Txt v="tiny" color={c.tints.green.fg}>
                  Protected
                </Txt>
              </Pressable>
            </Row>
            <Txt style={{ fontSize: 40, lineHeight: 46, fontWeight: '800', letterSpacing: -0.8, marginTop: space.sm, color: c.text }}>Book a verified pro, today.</Txt>
            <Pressable onPress={() => router.push('/search')} accessibilityRole="search" style={{ marginTop: space.lg, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, borderRadius: radius.pill, paddingLeft: 20, paddingRight: 8, height: 58, shadowColor: '#0B1B3A', shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } }}>
              <Icon name="search-outline" size={20} color={c.textMuted} />
              <Txt muted style={{ flex: 1, fontSize: 16 }} numberOfLines={1}>
                {t('home.searchPlaceholder')}
              </Txt>
              <Pressable onPress={() => router.push('/go-live')} accessibilityRole="button" accessibilityLabel="Say what you need" hitSlop={6} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="mic" size={19} color="#FFFFFF" />
              </Pressable>
            </Pressable>
            <Row gap={space.sm} style={{ marginTop: space.md }}>
              <PressScale onPress={() => router.push('/go-live')} label="Go live: say what you need" style={{ flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: c.heroBg, borderRadius: radius.pill, paddingVertical: 11, paddingHorizontal: 18 }}>
                <Pulse>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#F87171' }} />
                </Pulse>
                <Icon name="mic" size={15} color="#FFFFFF" />
                <Txt v="small" color="#FFFFFF" style={{ fontWeight: '700' }}>
                  Go live
                </Txt>
              </PressScale>
              <PressScale onPress={() => router.push('/match')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.tints.coral.bg, borderRadius: radius.pill, paddingVertical: 11, paddingHorizontal: 18 }}>
                <Icon name="moon-outline" size={15} color={c.tints.coral.fg} />
                <Txt v="small" color={c.tints.coral.fg} style={{ fontWeight: '700' }}>
                  Emergency & night
                </Txt>
              </PressScale>
            </Row>
            <Row gap={space.sm} style={{ marginTop: space.lg, flexWrap: 'wrap' }}>
              {QUICK.map((x) => (
                <PressScale key={x.label} onPress={() => router.push(x.to as never)} label={x.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, borderRadius: radius.pill, paddingVertical: 7, paddingLeft: 7, paddingRight: 14 }}>
                  <TintIcon name={x.icon} tint={x.tint} size={28} />
                  <Txt v="small" style={{ fontWeight: '600' }}>
                    {x.label}
                  </Txt>
                </PressScale>
              ))}
            </Row>
          </View>
          {slideshow}
        </View>
      ) : (
        <>
          {introTop}
          {slideshow}
          {introBottom}
        </>
      )}

      {/* Jobs that need you */}
      {attention.length ? (
        <>
          <RailHeader title={t('home.attention')} action={t('home.allJobs')} to="/jobs" />
          <Grid cols={wide ? 2 : 1} gap={wide ? space.md : 0}>
            {attention.map((j) => (
              <JobCard key={j.id} job={j} artisan={artisans.find((a) => a.id === j.artisanId)} />
            ))}
          </Grid>
        </>
      ) : null}

      {/* Face check: no ID card. Needed before the first booking. */}
      {needsFace ? (
        <PressScale onPress={() => router.push('/verify-customer')} style={{ marginTop: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: c.tints.sky.bg, borderRadius: radius.lg, padding: space.md }}>
          <TintIcon name="scan-outline" tint="sky" size={40} />
          <View style={{ flex: 1 }}>
            <Txt v="bodyStrong">Do your face check to book</Txt>
            <Txt v="small" muted>
              About a minute. No ID card needed.
            </Txt>
          </View>
          <Icon name="chevron-forward" size={18} color={c.textMuted} />
        </PressScale>
      ) : null}

      {/* Popular services: 3, then see more */}
      <RailHeader title={t('home.popular')} to="/categories" action="All" />
      <Expandable count={wide ? 2 : 1} more={`${POPULAR_SERVICES.length - perRow * (wide ? 2 : 1)} more services`} less="Fewer services" showCount={false} gap={wide ? space.md : space.sm}>
        {chunk(POPULAR_SERVICES, perRow).map((row, r) => (
          <Row key={r} gap={wide ? space.md : space.sm}>
            {row.map((s) => (
              <View key={s.categoryId} style={{ flex: 1 }}>
                <PhotoTile k={s.photo} icon={s.icon} tint={s.tint} title={s.title} height={wide ? 150 : 118} onPress={() => router.push({ pathname: '/service/[id]', params: { id: s.categoryId } })} />
              </View>
            ))}
          </Row>
        ))}
      </Expandable>

      {/* Packages: 3, then see more */}
      <RailHeader title="Packages" to="/packages" action="All" />
      {wide ? (
        <Expandable count={2} more="More packages" less="Fewer packages" gap={space.md}>
          {chunk(PACKAGES, 3).map((row, r) => (
            <Grid key={r} cols={3}>
              {row.map((p) => (
                <PressScale key={p.id} onPress={() => router.push({ pathname: '/package/[id]', params: { id: p.id } })} label={p.title} style={{ flex: 1, backgroundColor: c.card, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
                  <Photo k={p.photo} icon={p.icon} tint={p.tint} w={640} style={{ width: '100%', height: 150 }} iconSize={30} />
                  <View style={{ padding: space.md, gap: 2 }}>
                    <Txt v="bodyStrong" numberOfLines={1}>
                      {p.title}
                    </Txt>
                    <Txt v="small" muted numberOfLines={1}>
                      {p.tagline}
                    </Txt>
                    <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
                      <Txt v="small" style={{ fontWeight: '700' }}>
                        From {naira(p.fromPrice)}
                      </Txt>
                      <Txt v="small" muted>
                        {p.items.length} services · {p.duration}
                      </Txt>
                    </Row>
                  </View>
                </PressScale>
              ))}
            </Grid>
          ))}
        </Expandable>
      ) : (
        <Expandable count={3} more="More packages" less="Fewer packages">
          {PACKAGES.map((p) => (
            <PressScale key={p.id} onPress={() => router.push({ pathname: '/package/[id]', params: { id: p.id } })} label={p.title} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: c.card, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, padding: space.sm }}>
              <Photo k={p.photo} icon={p.icon} tint={p.tint} style={{ width: 76, height: 76, borderRadius: radius.md }} iconSize={26} />
              <View style={{ flex: 1 }}>
                <Txt v="bodyStrong">{p.title}</Txt>
                <Txt v="small" muted numberOfLines={1}>
                  {p.items.length} services · {p.duration}
                </Txt>
                <Txt v="small" style={{ fontWeight: '700', marginTop: 2 }}>
                  From {naira(p.fromPrice)}
                </Txt>
              </View>
              <View style={{ backgroundColor: c.primarySoft, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7, marginRight: 4 }}>
                <Txt v="tiny" color={c.primaryStrong}>
                  1 TAP
                </Txt>
              </View>
            </PressScale>
          ))}
        </Expandable>
      )}

      {/* All artisans: browse every trade, see skills and work */}
      <RailHeader title="All artisans" to="/artisans" action="Browse" />
      <PressScale onPress={() => router.push('/artisans')} label="Browse every artisan" style={{ height: wide ? 260 : 160, borderRadius: radius.lg, overflow: 'hidden', flexDirection: 'row', gap: 2, backgroundColor: c.card }}>
        {MOSAIC.map((m) => (
          <Photo key={m.k} k={m.k} icon={m.icon} tint="deep" w={320} style={{ flex: 1, height: '100%' }} iconSize={22} />
        ))}
        <Gradient colors={['rgba(5,18,45,0)', 'rgba(5,18,45,0.82)']} angle={180} stops={[0.3, 1]} />
        <View style={{ position: 'absolute', top: 10, left: 10, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 }}>
          <Txt v="tiny" color="#0B3D91">
            SEARCH BY TRADE
          </Txt>
        </View>
        <View style={{ position: 'absolute', left: 12, right: 12, bottom: 11 }}>
          <Txt v="bodyStrong" color="#FFFFFF" numberOfLines={1}>
            Browse every artisan
          </Txt>
          <Txt v="small" color="rgba(255,255,255,0.85)" numberOfLines={1}>
            {`${listed.length} verified · ${tradeCount} trades · skills and work`}
          </Txt>
        </View>
      </PressScale>

      {/* Favourites */}
      {saved.length ? (
        <>
          <RailHeader title={t('home.saved')} to="/favourites" />
          <Rail gap={space.lg}>
            {saved.map((a) => (
              <PressScale key={a.id} onPress={() => router.push({ pathname: '/artisan/[id]', params: { id: a.id } })} label={providerName(a)} style={{ width: 68, alignItems: 'center' }}>
                <View style={{ padding: 2, borderRadius: 34, borderWidth: 2, borderColor: c.primary }}>
                  <ProviderPhoto a={a} style={{ width: 58, height: 58, borderRadius: 29 }} textSize={18} />
                </View>
                <Txt v="tiny" center numberOfLines={1} style={{ marginTop: 6 }}>
                  {providerName(a).split(' ')[0]}
                </Txt>
              </PressScale>
            ))}
          </Rail>
        </>
      ) : null}

      {/* Top artisans / teams / agencies: one section, 3 each, then see more */}
      <RailHeader title="Top on Sleek" to={`/pros?kind=${topKind}`} action="All" />
      <Row gap={space.sm} style={{ marginBottom: space.md }}>
        {TOP_TABS.map((x) => {
          const on = x.k === topKind;
          return (
            <Pressable key={x.k} onPress={() => setTopKind(x.k)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: on ? c.heroBg : c.card, borderWidth: 1, borderColor: on ? c.heroBg : c.border }}>
              <Txt v="small" color={on ? '#FFFFFF' : c.text} style={{ fontWeight: '600' }}>
                {x.label}
              </Txt>
            </Pressable>
          );
        })}
      </Row>
      {wide ? (
        <Expandable key={topKind} count={2} gap={space.md}>
          {chunk(top, 2).map((row, r) => (
            <Grid key={r} cols={2}>
              {row.map((a) => (
                <ProviderRow key={a.id} a={a} categoryId={a.skills.find((s) => s.status === 'approved')?.categoryId ?? ''} />
              ))}
            </Grid>
          ))}
        </Expandable>
      ) : (
        <Expandable key={topKind} count={3}>
          {top.map((a) => (
            <ProviderRow key={a.id} a={a} categoryId={a.skills.find((s) => s.status === 'approved')?.categoryId ?? ''} />
          ))}
        </Expandable>
      )}

      {/* Refer & earn */}
      <PressScale onPress={() => router.push('/referrals')} style={{ marginTop: space.xl, flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: c.tints.gold.bg, borderRadius: radius.lg, padding: space.md }}>
        <TintIcon name="gift-outline" tint="gold" size={40} />
        <View style={{ flex: 1 }}>
          <Txt v="bodyStrong">Refer & earn</Txt>
          <Txt v="small" muted>
            Invite friends, get credit
          </Txt>
        </View>
        <Icon name="chevron-forward" size={18} color={c.textMuted} />
      </PressScale>
      {wide ? <WebFooter /> : null}
    </Screen>
  );
}

function chunk<T>(xs: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}
