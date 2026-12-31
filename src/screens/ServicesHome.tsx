import { router, useLocalSearchParams } from 'expo-router';
import { Select } from '../components/Select';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { FadeIn, GradientCard, Photo, PressScale, TintIcon } from '../components/kit';
import { Banner, Icon, IconButton, Pill, Row, Screen, Segmented, Spacer, Txt } from '../components/ui';
import { categoryName } from '../data/categories';
import type { ServiceItemKind } from '../domain/types';
import { useStore } from '../store';
import { radius, space, useTheme, type TintName } from '../theme';

const TINTS: TintName[] = ['sky', 'gold', 'teal', 'violet', 'coral', 'green', 'rose', 'deep'];
import { naira } from '../utils/format';

/**
 * Sleek Services: buy, sell and rent tools, materials and equipment. Open to
 * every profile (customer, artisan, team, agency). Can be linked to a booked
 * job (jobId param).
 */
export default function ServicesHome({ asPage }: { asPage?: boolean } = {}) {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ jobId?: string; categoryId?: string }>();
  const cartCount = useStore((s) => s.cart.length);
  const job = useStore((s) => s.jobs.find((j) => j.id === params.jobId));
  const [kind, setKind] = useState<ServiceItemKind>('product');
  const [group, setGroup] = useState<string | null>(null);
  const allProducts = useStore((s) => s.products);
  const sellers = useStore((s) => s.sellers);
  const SERVICE_ITEMS = useMemo(() => allProducts.filter((p) => p.status !== 'unlisted' && !sellers.find((x) => x.id === p.sellerId)?.suspended), [allProducts, sellers]);

  const groups = useMemo(() => [...new Set(SERVICE_ITEMS.filter((i) => i.kind === kind).map((i) => i.group))], [kind, SERVICE_ITEMS]);
  const items = useMemo(() => {
    let list = SERVICE_ITEMS.filter((i) => i.kind === kind && (!group || i.group === group));
    if (params.categoryId) list = [...list].sort((a, b) => Number(b.relatedCategoryIds.includes(params.categoryId!)) - Number(a.relatedCategoryIds.includes(params.categoryId!)));
    return list;
  }, [kind, group, params.categoryId, SERVICE_ITEMS]);

  return (
    <Screen title="Sleek Services" backTo={asPage || params.jobId ? undefined : '/home'} right={<IconButton icon="cart-outline" label="Cart" badge={cartCount} onPress={() => router.push({ pathname: '/cart', params: { jobId: params.jobId ?? '' } })} />}>
      {job ? (
        <Banner tone="primary" icon="link-outline" title={`For your job: ${job.title}`} body={`Showing items for ${categoryName(job.categoryId)} first. Deliver straight to your artisan.`} />
      ) : (
        <FadeIn>
          <GradientCard>
            <Txt v="tiny" color="#7DD3FC" style={{ letterSpacing: 1.5 }}>
              BUY · SELL · RENT
            </Txt>
            <Txt v="h2" color="#FFFFFF" style={{ marginTop: 4, maxWidth: 260 }}>
              Everything for the job, delivered
            </Txt>
            <Row gap={space.sm} style={{ marginTop: space.md }}>
              <PressScale onPress={() => router.push('/seller')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 }}>
                <Icon name="storefront-outline" size={15} color="#0B3D91" />
                <Txt v="small" color="#0B3D91" style={{ fontWeight: '700' }}>
                  Sell or rent yours
                </Txt>
              </PressScale>
              <PressScale onPress={() => router.push('/orders')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 }}>
                <Icon name="receipt-outline" size={15} color="#FFFFFF" />
                <Txt v="small" color="#FFFFFF" style={{ fontWeight: '600' }}>
                  My orders
                </Txt>
              </PressScale>
            </Row>
          </GradientCard>
        </FadeIn>
      )}
      <PressScale onPress={() => router.push({ pathname: '/assistant', params: params.jobId ? { jobId: params.jobId } : {} })} style={{ marginTop: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: c.tints.violet.bg, borderRadius: radius.lg, padding: space.md }}>
        <TintIcon name="sparkles" tint="violet" size={38} />
        <View style={{ flex: 1 }}>
          <Txt v="bodyStrong">Have a list? Sleek AI orders it</Txt>
          <Txt v="small" muted>
            Cheapest prices, one payment, delivered.
          </Txt>
        </View>
        <Icon name="chevron-forward" size={18} color={c.textMuted} />
      </PressScale>
      <Spacer />
      <Segmented value={kind} onChange={(k) => { setKind(k); setGroup(null); }} options={[{ value: 'product', label: 'Shop tools & materials' }, { value: 'rental', label: 'Rentals' }]} />
      <Spacer />
      <View style={{ marginTop: space.md }}>
        <Select label={kind === 'rental' ? 'What do you want to rent?' : 'Category'} options={[{ value: 'all', label: kind === 'rental' ? 'All rentals' : 'All products' }, ...groups.map((g) => ({ value: g, label: g }))]} value={group ?? 'all'} onChange={(v) => setGroup(v === 'all' ? null : v)} />
      </View>
      <Spacer />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {items.map((it) => {
          const discount = it.listPrice ? Math.round((1 - it.price / it.listPrice) * 100) : 0;
          return (
            <Pressable
              key={it.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/item/[id]', params: { id: it.id, jobId: params.jobId ?? '' } })}
              style={{ width: '48%', flexGrow: 1, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, padding: space.md }}
            >
              <Photo k={`item.${it.id}`} uri={it.photo} icon={it.icon} tint={TINTS[(it.group.length + it.name.length) % TINTS.length]} w={400} style={{ height: 112, borderRadius: radius.md }} iconSize={34} />
              <Txt v="bodyStrong" numberOfLines={2} style={{ marginTop: space.sm, minHeight: 40 }}>
                {it.name}
              </Txt>
              <Txt v="small" muted numberOfLines={1}>
                {it.vendor}
              </Txt>
              <Row style={{ marginTop: 6, justifyContent: 'space-between' }}>
                <Txt v="bodyStrong">
                  {naira(it.price)}
                  <Txt v="small" muted>
                    /{it.unit}
                  </Txt>
                </Txt>
                {discount > 0 ? <Pill label={`-${discount}%`} tone="success" /> : null}
              </Row>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
