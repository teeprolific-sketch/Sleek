/**
 * Cards for artisans, teams and agencies in the redesigned screens: a photo of
 * the person (or crew) at work, their trade, rating and one-tap booking.
 */
import { readyForWork } from '../domain/activation';
import { VerifiedMark } from './domain';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { categoryName } from '../data/categories';
import { tradePhotoKey } from '../data/photos';
import { photoSource } from '../data/photoSource';
import { displayRating } from '../domain/trust';
import type { Artisan } from '../domain/types';
import { radius, space, useTheme } from '../theme';
import { initials, naira } from '../utils/format';
import { Gradient, mix, Photo, PressScale } from './kit';
import { Icon, Row, Txt } from './ui';

export const KIND_LABEL: Record<Artisan['accountType'], string> = { individual: 'Artisan', team: 'Team', agency: 'Agency' };

export function providerName(a: Artisan) {
  return a.businessName ?? a.name;
}

export function mainTrade(a: Artisan, categoryId?: string) {
  const s = a.skills.filter((x) => x.status === 'approved');
  const id = categoryId && s.some((x) => x.categoryId === categoryId) ? categoryId : s[0]?.categoryId;
  return id ? categoryName(id) : '';
}

/**
 * The provider's photo (them at work). Without their own photo yet, a photo of their
 * main trade at work, so no card is ever left empty; initials only if neither exists.
 */
export function artisanPhotoKey(a: Artisan): string | undefined {
  const trade = a.skills.find((x) => x.status === 'approved')?.categoryId ?? a.skills[0]?.categoryId;
  return photoSource(`pro.${a.id}`) ? `pro.${a.id}` : trade && photoSource(tradePhotoKey(trade)) ? tradePhotoKey(trade) : undefined;
}

export function ProviderPhoto({ a, style, textSize = 28 }: { a: Artisan; style?: object; textSize?: number }) {
  const key = artisanPhotoKey(a);
  if (key) return <Photo k={key} focus="50% 30%" style={[{ backgroundColor: a.avatarColor }, style]} />;
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: a.avatarColor }, style]}>
      <Gradient colors={[a.avatarColor, mix('#0B3D91', 0.9)]} angle={160} />
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <Txt color="#FFFFFF" style={{ fontSize: textSize, fontWeight: '700', letterSpacing: 0.5 }}>
          {initials(providerName(a))}
        </Txt>
      </View>
    </View>
  );
}

function open(a: Artisan, categoryId?: string) {
  router.push({ pathname: '/artisan/[id]', params: { id: a.id, categoryId: categoryId ?? '' } });
}

/** Tall card for horizontal rails (Top artisans / teams / agencies). */
export function ProviderCard({ a, categoryId, width = 168, fill }: { a: Artisan; categoryId?: string; width?: number; fill?: boolean }) {
  const { c } = useTheme();
  const rating = displayRating(a);
  return (
    <PressScale onPress={() => open(a, categoryId)} label={providerName(a)} style={{ width: fill ? undefined : width, borderRadius: radius.lg, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
      <ProviderPhoto a={a} style={{ height: 118 }} />
      <View style={{ position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 }}>
        {readyForWork(a) ? <Icon name="shield-checkmark" size={11} color="#0EA5E9" /> : null}
        <Txt v="tiny" color="#0B3D91">
          {KIND_LABEL[a.accountType]}
        </Txt>
      </View>
      <View style={{ padding: space.md, gap: 2 }}>
        <Txt v="bodyStrong" numberOfLines={1}>
          {providerName(a)}
        </Txt>
        <Txt v="small" muted numberOfLines={1}>
          {mainTrade(a, categoryId)}
          {a.accountType !== 'individual' && a.workers.length ? ` · ${a.workers.length} pros` : ''}
        </Txt>
        <Row gap={4} style={{ marginTop: 4 }}>
          <Icon name="star" size={13} color={c.star} />
          <Txt v="small" style={{ fontWeight: '600' }}>
            {rating.toFixed(1)}
          </Txt>
          <Txt v="small" muted>
            · {a.stats.completedJobs} jobs
          </Txt>
        </Row>
      </View>
    </PressScale>
  );
}

/** Full-width row for the service page: photo, name, rating, price, one-tap Book. */
export function ProviderRow({ a, categoryId }: { a: Artisan; categoryId: string }) {
  const { c } = useTheme();
  const rating = displayRating(a);
  const price = a.startingPrices[categoryId];
  return (
    <PressScale onPress={() => open(a, categoryId)} label={providerName(a)} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', backgroundColor: c.card, borderRadius: radius.lg, padding: space.sm, borderWidth: 1, borderColor: c.border, marginBottom: space.sm }}>
      <ProviderPhoto a={a} style={{ width: 72, height: 72, borderRadius: radius.md }} textSize={20} />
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
            {rating.toFixed(1)}
          </Txt>
          <Txt v="small" muted numberOfLines={1}>
            · {a.stats.completedJobs} jobs · {a.area}
          </Txt>
        </Row>
        {price ? (
          <Txt v="small" muted>
            From <Txt v="small" style={{ fontWeight: '700' }}>{naira(price)}</Txt>
          </Txt>
        ) : null}
      </View>
      <PressScale
        onPress={() => router.push({ pathname: '/book/[id]', params: { id: a.id, categoryId } })}
        label={`Book ${providerName(a)}`}
        style={{ backgroundColor: c.primary, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 9, marginRight: 4 }}
      >
        <Txt v="small" color={c.primaryText} style={{ fontWeight: '700' }}>
          Book
        </Txt>
      </PressScale>
    </PressScale>
  );
}
