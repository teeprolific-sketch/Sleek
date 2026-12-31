import { router, useLocalSearchParams } from 'expo-router';
import { takesWork } from '../../domain/activation';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { FadeIn, Gradient, ItemPhoto, Photo, TintIcon, TradeThumb } from '../../components/kit';
import { KIND_LABEL, ProviderPhoto, providerName } from '../../components/providers';
import { Button, EmptyState, Icon, Row, Screen, Txt } from '../../components/ui';
import { category } from '../../data/categories';
import { servicePackage } from '../../data/showcase';
import { displayRating } from '../../domain/trust';
import type { Artisan, Job } from '../../domain/types';
import { useMyCustomer, useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { naira } from '../../utils/format';

/** The next few Saturdays, for event rentals. */
function saturday(weeks: number) {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7) + weeks * 7);
  d.setHours(9, 0, 0, 0);
  return d;
}
const EVENT_DATES = [
  { label: 'This Saturday', date: () => saturday(0) },
  { label: 'Next Saturday', date: () => saturday(1) },
  { label: 'In 2 weeks', date: () => saturday(2) },
];

/** Teams and agencies lead packages (they can cover several trades); individuals are the fallback. */
function leaders(all: Artisan[], jobs: Job[], categoryId: string, city?: string) {
  const kindRank = { agency: 2, team: 2, individual: 0 } as const;
  return all
    .filter((a) => takesWork(a, jobs, categoryId))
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
  const jobs = useStore((s) => s.jobs);
  const lead = useMemo(() => (p ? leaders(artisans, jobs, p.items[0].categoryId, me?.city) : []), [artisans, jobs, p, me?.city]);
  const [pick, setPick] = useState(0);
  const products = useStore((s) => s.products);
  const addToCart = useStore((s) => s.addToCart);
  const extras = useMemo(() => (p?.services ?? []).map((x) => ({ ...x, item: products.find((it) => it.id === x.itemId && it.status !== 'unlisted') })).filter((x) => x.item), [p, products]);
  const [off, setOff] = useState<Record<string, boolean>>({});
  const [eventIn, setEventIn] = useState(0);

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

        {extras.length ? (
          <>
            <Txt v="h3" style={{ marginTop: space.lg }}>
              Rent what you need
            </Txt>
            <Txt v="small" muted style={{ marginBottom: space.md }}>
              From Sleek Services, delivered and set up. Untick what you already have.
            </Txt>
            {extras.map(({ item, qty = 1 }) => {
              const on = !off[item!.id];
              return (
                <Pressable key={item!.id} onPress={() => setOff((o) => ({ ...o, [item!.id]: on }))} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.border }}>
                  <ItemPhoto item={item!} iconSize={20} style={{ width: 44, height: 44, borderRadius: 10 }} />
                  <View style={{ flex: 1 }}>
                    <Txt v="bodyStrong" numberOfLines={1}>
                      {qty > 1 ? `${qty} × ` : ''}
                      {item!.name}
                    </Txt>
                    <Txt v="small" muted>
                      {naira(item!.price * qty)}/{item!.unit}
                      {item!.deposit ? ` · refundable deposit ${naira(item!.deposit * qty)}` : ''}
                    </Txt>
                  </View>
                  <Icon name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? c.primary : c.textMuted} />
                </Pressable>
              );
            })}
            <Row wrap gap={8} style={{ marginTop: space.md }}>
              {EVENT_DATES.map((d, i) => (
                <Pressable key={d.label} onPress={() => setEventIn(i)} accessibilityRole="radio" accessibilityState={{ checked: eventIn === i }} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, borderColor: eventIn === i ? c.primary : c.border, backgroundColor: eventIn === i ? c.primarySoft : c.card }}>
                  <Txt v="small" color={eventIn === i ? c.primary : c.text}>
                    {d.label}
                  </Txt>
                </Pressable>
              ))}
            </Row>
            <Button
              variant="secondary"
              icon="bag-add-outline"
              style={{ marginTop: space.md }}
              title={(() => {
                const picked = extras.filter((x) => !off[x.item!.id]);
                return picked.length ? `Add ${picked.length} to cart · ${naira(picked.reduce((t, x) => t + x.item!.price * (x.qty ?? 1), 0))}/day` : 'Nothing ticked';
              })()}
              disabled={extras.every((x) => off[x.item!.id])}
              onPress={() => {
                const start = EVENT_DATES[eventIn].date().toISOString();
                for (const x of extras) if (!off[x.item!.id]) addToCart({ itemId: x.item!.id, qty: x.qty ?? 1, rentalDays: 1, rentalStart: start });
                router.push('/cart');
              }}
            />
          </>
        ) : null}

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
