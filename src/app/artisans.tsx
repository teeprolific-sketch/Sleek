import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { FadeIn, Grid, PressScale, TradeThumb } from '../components/kit';
import { KIND_LABEL, ProviderPhoto, providerName } from '../components/providers';
import { Select, TRADE_LIST, type SelectOption } from '../components/Select';
import { WorkStrip } from '../components/shop';
import { EmptyState, Icon, Row, Screen, Txt } from '../components/ui';
import { VerifiedMark } from '../components/domain';
import { categoryName } from '../data/categories';
import { approvedTrades, listedProviders, matchesQuery } from '../domain/directory';
import { displayRating } from '../domain/trust';
import type { Artisan } from '../domain/types';
import { useStore } from '../store';
import { radius, space, useTheme, useWide } from '../theme';
import { naira } from '../utils/format';

const PAGE = 12;
type Kind = Artisan['accountType'] | 'all';
const KINDS: { k: Kind; label: string }[] = [
  { k: 'all', label: 'All' },
  { k: 'individual', label: 'Artisans' },
  { k: 'team', label: 'Teams' },
  { k: 'agency', label: 'Agencies' },
];

/**
 * Every artisan, team and agency on Sleek. Search by name, trade or area, pick
 * a trade from the list, and see each one's skills and work before opening
 * their page. Shows 12 at a time so the list never gets heavy.
 */
export default function AllArtisans() {
  const { c } = useTheme();
  const wide = useWide();
  const params = useLocalSearchParams<{ categoryId?: string }>();
  const artisans = useStore((s) => s.artisans);
  const jobs = useStore((s) => s.jobs);
  const [q, setQ] = useState('');
  const [trade, setTrade] = useState(params.categoryId || 'all');
  const [kind, setKind] = useState<Kind>('all');
  const [shown, setShown] = useState(PAGE);

  const listed = useMemo(() => listedProviders(artisans, jobs), [artisans, jobs]);
  // Only trades someone actually offers, so the dropdown never leads to an empty list.
  const tradeOptions: SelectOption[] = useMemo(() => {
    const offered = new Set(listed.flatMap((a) => approvedTrades(a)));
    return [{ value: 'all', label: 'All trades' }, ...TRADE_LIST.filter((o) => offered.has(o.value))];
  }, [listed, jobs]);
  const list = useMemo(
    () => listed.filter((a) => (kind === 'all' || a.accountType === kind) && (trade === 'all' || approvedTrades(a).includes(trade)) && matchesQuery(a, q)),
    [listed, kind, trade, q, jobs],
  );
  const reset = () => setShown(PAGE);

  return (
    <Screen title="All artisans" subtitle={`${listed.length} on Sleek`} width="page">
      {/* Search */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, borderRadius: radius.pill, paddingHorizontal: space.md, height: 48 }}>
        <Icon name="search-outline" size={18} color={c.textMuted} />
        <TextInput
          value={q}
          onChangeText={(v) => {
            setQ(v);
            reset();
          }}
          placeholder="Name, trade or area"
          placeholderTextColor={c.textMuted}
          accessibilityLabel="Search artisans"
          style={{ flex: 1, color: c.text, fontSize: 15, height: '100%' }}
          returnKeyType="search"
        />
        {q ? (
          <Pressable onPress={() => setQ('')} accessibilityLabel="Clear search" hitSlop={8}>
            <Icon name="close-circle" size={18} color={c.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {/* Trade dropdown */}
      <View style={{ marginTop: space.md }}>
        <Select
          label="Trade"
          options={tradeOptions}
          value={trade}
          onChange={(v) => {
            setTrade(v);
            reset();
          }}
        />
      </View>

      {/* Artisans, teams, agencies */}
      <Row gap={space.sm} style={{ marginBottom: space.md }}>
        {KINDS.map((x) => {
          const on = x.k === kind;
          return (
            <Pressable
              key={x.k}
              onPress={() => {
                setKind(x.k);
                reset();
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: on ? c.heroBg : c.card, borderWidth: 1, borderColor: on ? c.heroBg : c.border }}
            >
              <Txt v="small" color={on ? '#FFFFFF' : c.text} style={{ fontWeight: '600' }}>
                {x.label}
              </Txt>
            </Pressable>
          );
        })}
      </Row>

      <Txt v="small" muted style={{ marginBottom: space.sm }}>
        {list.length === 1 ? '1 result' : `${list.length} results`}
      </Txt>

      {list.length ? (
        <Grid cols={wide ? 2 : 1} gap={wide ? space.md : 0}>
          {list.slice(0, shown).map((a, i) => (
            <ArtisanTile key={a.id} a={a} trade={trade === 'all' ? undefined : trade} delay={Math.min(i, 6) * 40} />
          ))}
        </Grid>
      ) : (
        <EmptyState icon="search-outline" title="No one matches yet" body="Try another trade or a shorter search." action="Clear filters" onAction={() => { setQ(''); setTrade('all'); setKind('all'); reset(); }} />
      )}

      {list.length > shown ? (
        <PressScale onPress={() => setShown((n) => n + PAGE)} label="Show more" style={{ marginTop: space.sm, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, paddingHorizontal: 18, paddingVertical: 10 }}>
          <Txt v="small" style={{ fontWeight: '600' }}>
            Show more ({list.length - shown})
          </Txt>
          <Icon name="chevron-down" size={15} color={c.textMuted} />
        </PressScale>
      ) : null}
    </Screen>
  );
}

/** Photo, name, rating, every approved skill, and a strip of their work. */
function ArtisanTile({ a, trade, delay }: { a: Artisan; trade?: string; delay: number }) {
  const { c } = useTheme();
  const skills = approvedTrades(a);
  const ordered = trade ? [trade, ...skills.filter((s) => s !== trade)] : skills;
  const price = a.startingPrices[trade ?? ordered[0]];
  return (
    <FadeIn delay={delay}>
      <PressScale
        onPress={() => router.push({ pathname: '/artisan/[id]', params: { id: a.id, categoryId: trade ?? '' } })}
        label={providerName(a)}
        style={{ backgroundColor: c.card, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, padding: space.md, marginBottom: space.sm }}
      >
        <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
          <ProviderPhoto a={a} style={{ width: 64, height: 64, borderRadius: radius.md }} textSize={20} />
          <View style={{ flex: 1, gap: 2 }}>
            <Row gap={4}>
              <Txt v="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
                {providerName(a)}
              </Txt>
              <VerifiedMark a={a} />
            </Row>
            <Row gap={4}>
              <Icon name="star" size={12} color={c.star} />
              <Txt v="small" style={{ fontWeight: '600' }}>
                {displayRating(a).toFixed(1)}
              </Txt>
              <Txt v="small" muted numberOfLines={1} style={{ flexShrink: 1 }}>
                · {a.stats.completedJobs} jobs · {a.area}
              </Txt>
            </Row>
            <Txt v="small" muted>
              {KIND_LABEL[a.accountType]}
              {a.accountType !== 'individual' && a.workers.length ? ` · ${a.workers.length} pros` : ''}
              {price ? ' · from ' : ''}
              {price ? <Txt v="small" style={{ fontWeight: '700' }}>{naira(price)}</Txt> : null}
            </Txt>
          </View>
          <Icon name="chevron-forward" size={18} color={c.textMuted} />
        </Row>
        {/* Skills */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: space.sm }}>
          {ordered.slice(0, 4).map((id) => (
            <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingLeft: 3, paddingRight: 10, paddingVertical: 3, backgroundColor: id === trade ? c.primarySoft : c.surfaceAlt }}>
              <TradeThumb categoryId={id} size={22} radius={11} />
              <Txt v="tiny" color={id === trade ? c.primaryStrong : c.text} style={{ fontWeight: '600' }}>
                {categoryName(id)}
              </Txt>
            </View>
          ))}
          {ordered.length > 4 ? (
            <Txt v="tiny" muted style={{ alignSelf: 'center' }}>
              +{ordered.length - 4} more
            </Txt>
          ) : null}
        </View>
        {/* Work */}
        <WorkStrip artisan={a} size={56} />
      </PressScale>
    </FadeIn>
  );
}
