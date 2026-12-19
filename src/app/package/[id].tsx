import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { FadeIn, Gradient, Photo, TintIcon, TradeThumb } from '../../components/kit';
import { KIND_LABEL, ProviderPhoto, providerName } from '../../components/providers';
import { Button, EmptyState, Icon, Row, Screen, Txt } from '../../components/ui';
import { category } from '../../data/categories';
import { servicePackage } from '../../data/showcase';
import { displayRating, identityVerified } from '../../domain/trust';
import type { Artisan } from '../../domain/types';
import { useMyCustomer, useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { naira } from '../../utils/format';

/** Teams and agencies lead packages (they can cover several trades); individuals are the fallback. */
function leaders(all: Artisan[], categoryId: string, city?: string) {
  const kindRank = { agency: 2, team: 2, individual: 0 } as const;
  return all
    .filter((a) => !a.suspended && identityVerified(a.identity) && a.skills.some((s) => s.categoryId === categoryId && s.status === 'approved'))
    .sort((x, y) => kindRank[y.accountType] - kindRank[x.accountType] || Number(y.city === city) - Number(x.city === city) || displayRating(y) - displayRating(x))
    .slice(0, 3);
}

/** A package: what's included, who leads it, one tap to book. */
export default function PackagePage() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = servicePackage(id);
  const me = useMyCustomer();
  const artisans = useStore((s) => s.artisans);
  const lead = useMemo(() => (p ? leaders(artisans, p.items[0].categoryId, me?.city) : []), [artisans, p, me?.city]);
  const [pick, setPick] = useState(0);

  if (!p) {
    return (
      <Screen title="Package">
        <EmptyState icon="gift-outline" title="Package not found" body="It may have been changed. Have a look at the other packages." />
      </Screen>
    );
  }
  const chosen = lead[pick];
  const book = () => {
    if (!chosen) return;
    router.push({
      pathname: '/book/[id]',
      params: { id: chosen.id, categoryId: p.items[0].categoryId, description: `${p.title} package: ${p.items.map((i) => i.label).join(', ')}.` },
    });
  };

  return (
    <Screen
      back={false}
      padded={false}
      footer={
        <Row style={{ justifyContent: 'space-between' }} gap={space.md}>
          <View>
            <Txt v="small" muted>
              From
            </Txt>
            <Txt v="h2">{naira(p.fromPrice)}</Txt>
          </View>
          <Button title="Book package" icon="flash" onPress={book} disabled={!chosen} full={false} style={{ flex: 1 }} />
        </Row>
      }
    >
      <View style={{ height: 250 }}>
        <Photo k={p.photo} icon={p.icon} tint={p.tint} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} iconSize={64} />
        <Gradient colors={['rgba(5,18,45,0.35)', 'rgba(5,18,45,0)', 'rgba(5,18,45,0.85)']} angle={180} stops={[0, 0.35, 1]} />
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityLabel="Go back" style={{ position: 'absolute', top: space.md, left: space.md, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="chevron-back" size={22} color="#0B3D91" />
        </Pressable>
        <View style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg }}>
          <Txt v="tiny" color="#7DD3FC" style={{ letterSpacing: 1.5 }}>
            PACKAGE · {p.duration.toUpperCase()}
          </Txt>
          <Txt v="display" color="#FFFFFF">
            {p.title}
          </Txt>
          <Txt color="rgba(255,255,255,0.88)">{p.tagline}</Txt>
        </View>
      </View>

      <View style={{ padding: space.lg }}>
        <Txt v="h3" style={{ marginBottom: space.md }}>
          What’s included
        </Txt>
        {p.items.map((it, i) => (
          <FadeIn key={it.label} delay={i * 60}>
            <Row gap={space.md} style={{ marginBottom: space.md }}>
              <TradeThumb categoryId={it.categoryId} size={40} radius={10} />
              <Txt style={{ flex: 1 }}>{it.label}</Txt>
              <Icon name="checkmark-circle" size={20} color={c.success} />
            </Row>
          </FadeIn>
        ))}

        <Txt v="h3" style={{ marginTop: space.lg, marginBottom: space.md }}>
          Led by
        </Txt>
        {lead.length ? (
          lead.map((a, i) => {
            const on = i === pick;
            return (
              <Pressable key={a.id} onPress={() => setPick(i)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.sm, borderRadius: radius.lg, borderWidth: on ? 2 : 1, borderColor: on ? c.primary : c.border, backgroundColor: c.card, marginBottom: space.sm }}>
                <ProviderPhoto a={a} style={{ width: 52, height: 52, borderRadius: radius.md }} textSize={16} />
                <View style={{ flex: 1 }}>
                  <Txt v="bodyStrong" numberOfLines={1}>
                    {providerName(a)}
                  </Txt>
                  <Txt v="small" muted>
                    {KIND_LABEL[a.accountType]} · ★ {displayRating(a).toFixed(1)} · {a.stats.completedJobs} jobs
                  </Txt>
                </View>
                <Icon name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={on ? c.primary : c.textMuted} />
              </Pressable>
            );
          })
        ) : (
          <Txt muted>No team is free for this package right now.</Txt>
        )}

        <Row gap={6} style={{ marginTop: space.md }}>
          <Icon name="lock-closed" size={13} color={c.textMuted} />
          <Txt v="small" muted>
            Paid into Sleek Protect Pay. Released when you approve.
          </Txt>
        </Row>
      </View>
    </Screen>
  );
}
