import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { FadeIn, Gradient, Photo, PhotoTile, Rail, RailHeader } from '../../components/kit';
import { KIND_LABEL, ProviderRow } from '../../components/providers';
import { EmptyState, Icon, Row, Screen, Txt } from '../../components/ui';
import { category } from '../../data/categories';
import { PACKAGES, serviceTile } from '../../data/showcase';
import { displayRating, identityVerified } from '../../domain/trust';
import type { Artisan } from '../../domain/types';
import { useMyCustomer, useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { naira } from '../../utils/format';

type Kind = 'all' | Artisan['accountType'];
const TABS: { k: Kind; label: string }[] = [
  { k: 'all', label: 'All' },
  { k: 'individual', label: 'Artisans' },
  { k: 'team', label: 'Teams' },
  { k: 'agency', label: 'Agencies' },
];

/** One service: a big photo, then every verified artisan, team and agency offering it. Book in one tap. */
export default function ServicePage() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMyCustomer();
  const artisans = useStore((s) => s.artisans);
  const [kind, setKind] = useState<Kind>('all');
  const cat = category(id);
  const tile = serviceTile(id);

  const offering = useMemo(
    () =>
      artisans
        .filter((a) => !a.suspended && identityVerified(a.identity) && a.skills.some((s) => s.categoryId === id && s.status === 'approved'))
        .sort((x, y) => Number(y.city === me?.city) - Number(x.city === me?.city) || displayRating(y) - displayRating(x)),
    [artisans, id, me?.city],
  );
  const shown = kind === 'all' ? offering : offering.filter((a) => a.accountType === kind);
  const packs = PACKAGES.filter((p) => p.items.some((i) => i.categoryId === id));

  return (
    <Screen back={false} padded={false}>
      <View style={{ height: 230 }}>
        <Photo k={tile?.photo} icon={cat.icon} tint={tile?.tint ?? 'sky'} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} iconSize={64} />
        <Gradient colors={['rgba(5,18,45,0.35)', 'rgba(5,18,45,0)', 'rgba(5,18,45,0.82)']} angle={180} stops={[0, 0.35, 1]} />
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityLabel="Go back" style={{ position: 'absolute', top: space.md, left: space.md, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="chevron-back" size={22} color="#0B3D91" />
        </Pressable>
        <View style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg }}>
          <Txt v="display" color="#FFFFFF">
            {tile?.title ?? cat.name}
          </Txt>
          <Row gap={6} style={{ marginTop: 4 }}>
            <Icon name="shield-checkmark" size={14} color="#7DD3FC" />
            <Txt v="small" color="rgba(255,255,255,0.88)">
              {offering.length} verified · money protected
            </Txt>
          </Row>
        </View>
      </View>

      <View style={{ padding: space.lg }}>
        <Row gap={space.sm}>
          {TABS.map((t) => {
            const on = kind === t.k;
            const n = t.k === 'all' ? offering.length : offering.filter((a) => a.accountType === t.k).length;
            return (
              <Pressable key={t.k} onPress={() => setKind(t.k)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: on ? c.heroBg : c.card, borderWidth: 1, borderColor: on ? c.heroBg : c.border }}>
                <Txt v="small" color={on ? '#FFFFFF' : c.text} style={{ fontWeight: '600' }}>
                  {t.label} {n ? n : ''}
                </Txt>
              </Pressable>
            );
          })}
        </Row>

        {packs.length ? (
          <>
            <RailHeader title="Packages with this" action={null} />
            <Rail>
              {packs.map((p) => (
                <PhotoTile key={p.id} k={p.photo} icon={p.icon} tint={p.tint} title={p.title} subtitle={`From ${naira(p.fromPrice)}`} badge="1 tap" width={210} height={120} onPress={() => router.push({ pathname: '/package/[id]', params: { id: p.id } })} />
              ))}
            </Rail>
          </>
        ) : null}

        <RailHeader title={kind === 'all' ? 'Who offers it' : `${KIND_LABEL[kind]}s`} action={null} />
        {shown.length ? (
          shown.map((a, i) => (
            <FadeIn key={a.id} delay={Math.min(i, 6) * 50}>
              <ProviderRow a={a} categoryId={id} />
            </FadeIn>
          ))
        ) : (
          <EmptyState icon="search-outline" title="No one here yet" body="Try another tab, or tap Find me someone on the home screen." />
        )}
      </View>
    </Screen>
  );
}
