import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { AvailabilityPill, BadgeRow } from '../../components/domain';
import { FavouriteButton } from '../../components/jobParts';
import { ShopAvatar, ShopCover, WorkSlideshow, WorkViewer } from '../../components/shop';
import { shopTheme } from '../../data/shop';
import { TradeThumb } from '../../components/kit';
import { PriceGuide } from '../../components/PriceGuide';
import { areaDistanceKm } from '../../domain/geo';
import { Avatar, Banner, Button, Card, Divider, Icon, KeyValue, Pill, Row, Screen, Section, Stars, Stat, Txt } from '../../components/ui';
import { category, categoryName } from '../../data/categories';
import { availabilityNow } from '../../domain/availability';
import { rankScore } from '../../domain/ranking';
import { displayRating, identityVerified, trustScore } from '../../domain/trust';
import { SKILL_STATUS_LABEL } from '../../domain/verification';
import { feeSummary } from '../../domain/fees';
import { artisanCovered } from '../../domain/protection';
import { useStore } from '../../store';
import { space, useTheme } from '../../theme';
import { day, naira } from '../../utils/format';

export default function ArtisanProfile() {
  const { c } = useTheme();
  const { id, categoryId } = useLocalSearchParams<{ id: string; categoryId?: string }>();
  const artisan = useStore((s) => s.artisans.find((a) => a.id === id));
  const jobs = useStore((s) => s.jobs);
  const allReviews = useStore((s) => s.reviews);
  const role = useStore((s) => s.session.role);
  const me = useStore((s) => s.customers.find((c) => c.id === s.session.userId));
  const reviews = useMemo(() => allReviews.filter((r) => r.artisanId === id), [allReviews, id]);
  const [viewing, setViewing] = useState<number | null>(null);

  if (!artisan) return <Screen title="Artisan">{<Txt>Not found.</Txt>}</Screen>;
  const now = Date.now();
  const state = availabilityNow(jobs, artisan, now);
  const rating = displayRating(artisan);
  const score = rankScore(artisan, categoryId || undefined, now);
  const approved = artisan.skills.filter((s) => s.status === 'approved');
  const teamSkills = [...new Set(artisan.workers.flatMap((w) => w.skills.filter((s) => s.status === 'approved').map((s) => s.categoryId)))];
  const bookable = [...new Set([...approved.map((s) => s.categoryId), ...teamSkills])];
  const primaryCat = categoryId && bookable.includes(categoryId) ? categoryId : bookable[0];

  const theme = shopTheme(artisan);
  const work = artisan.shop?.portfolio ?? [];
  return (
    <Screen
      padded={false}
      title={artisan.businessName ?? artisan.name}
      right={<FavouriteButton artisanId={artisan.id} size={26} />}
      footer={
        role === 'customer' ? (
          <Button
            title={state === 'offline' ? 'Not taking bookings' : `Request ${category(primaryCat).name}`}
            icon="chatbubbles-outline"
            disabled={state === 'offline' || !primaryCat}
            onPress={() => router.push({ pathname: '/book/[id]', params: { id: artisan.id, categoryId: primaryCat } })}
          />
        ) : undefined
      }
    >
      <ShopCover artisan={artisan} height={170} />
      <View style={{ paddingHorizontal: space.lg }}>
      <View style={{ marginTop: -52, flexDirection: 'row', alignItems: 'flex-end', gap: space.md }}>
        <ShopAvatar artisan={artisan} size={104} />
        <View style={{ flex: 1, paddingBottom: 6 }}>
          <AvailabilityPill state={state} />
        </View>
      </View>
      <View style={{ marginTop: space.sm, gap: 6 }}>
        <Txt v="h1">{artisan.businessName ?? artisan.name}</Txt>
        {artisan.businessName ? (
          <Txt v="small" muted>
            Led by {artisan.name}
          </Txt>
        ) : null}
        {artisan.shop?.tagline ? (
          <Txt color={theme.to} style={{ fontWeight: '600' }}>
            {artisan.shop.tagline}
          </Txt>
        ) : null}
        <Row gap={6}>
          <Stars value={rating} />
          <Txt v="small" muted>
            {rating.toFixed(1)} ({artisan.stats.ratingCount} reviews) · {artisan.stats.completedJobs} jobs
          </Txt>
        </Row>
        <Row gap={6}>
          <Icon name="location-outline" size={14} color={c.textMuted} />
          <Txt v="small" muted>
            {artisan.area}, {artisan.city}
            {me && areaDistanceKm(me, artisan) != null ? ` · ~${areaDistanceKm(me, artisan)} km` : ''}
          </Txt>
        </Row>
      </View>
      <View style={{ marginTop: space.md }}>
        <BadgeRow artisan={artisan} />
      </View>
      <Section title={`Work (${work.length} ${work.length === 1 ? 'piece' : 'photos & videos'})`}>
        {work.length ? (
          <WorkSlideshow artisan={artisan} onOpen={setViewing} />
        ) : (
          <Card tone="soft">
            <Txt muted>No work photos yet.</Txt>
          </Card>
        )}
      </Section>
      <WorkViewer artisan={artisan} start={viewing} onClose={() => setViewing(null)} />

      {primaryCat ? (
        <Pressable onPress={() => router.push('/guarantee')} accessibilityRole="link" style={{ marginTop: space.md }}>
          <Row gap={8}>
            <Icon name={artisanCovered(artisan, category(primaryCat), now).covered ? 'ribbon' : 'ribbon-outline'} size={18} color={artisanCovered(artisan, category(primaryCat), now).covered ? c.success : c.textMuted} />
            <Txt v="small" style={{ flex: 1 }}>
              {artisanCovered(artisan, category(primaryCat), now).covered
                ? `${category(primaryCat).name} jobs with ${artisan.businessName ?? artisan.name.split(' ')[0]} get Sleek Protection after approval.`
                : `Sleek Protection: ${artisanCovered(artisan, category(primaryCat), now).reason?.replace(/\.$/, '').toLowerCase()}. Your payment is still protected by Sleek Protect Pay until you approve.`}
            </Txt>
            <Txt v="small" color={c.primary} style={{ fontWeight: '700' }}>
              What’s covered
            </Txt>
          </Row>
        </Pressable>
      ) : null}
      <Row gap={space.sm} style={{ marginTop: space.lg }}>
        <Stat label="Sleek Protect Pay jobs done" value={String(artisan.stats.completedJobs)} icon="checkmark-done-outline" />
        <Stat label="Trust score" value={`${trustScore(artisan, now)}`} icon="shield-checkmark-outline" />
        <Stat label="On time" value={`${Math.round(artisan.stats.onTimeRate * 100)}%`} icon="time-outline" />
      </Row>

      {artisan.bio ? (
        <Section title="About">
          <Txt>{artisan.bio}</Txt>
          <Txt v="small" muted style={{ marginTop: 6 }}>
            {artisan.yearsExperience} years experience · On Sleek since {day(artisan.joinedAt)}
          </Txt>
        </Section>
      ) : null}

      <Section title="Verified skills">
        {bookable.map((cid) => (
          <Card key={cid} style={{ marginBottom: space.sm }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={space.md} style={{ flex: 1 }}>
                <TradeThumb categoryId={cid} size={44} radius={10} />
                <View style={{ flex: 1 }}>
                  <Txt v="bodyStrong">{category(cid).name}</Txt>
                  <Txt v="small" muted>
                    Proof-of-work video approved{artisan.skills.find((s) => s.categoryId === cid)?.qualityScore ? ` · quality ${artisan.skills.find((s) => s.categoryId === cid)!.qualityScore}/5` : ''}
                  </Txt>
                </View>
              </Row>
              <View style={{ alignItems: 'flex-end' }}>
                <Txt v="bodyStrong">{artisan.startingPrices[cid] ? `from ${naira(artisan.startingPrices[cid])}` : ''}</Txt>
                {me ? <PriceGuide compact categoryId={cid} city={me.city} area={me.area} /> : null}
              </View>
            </Row>
            <Row gap={6} style={{ marginTop: space.sm, alignItems: 'flex-start' }}>
              <Icon name="shield-checkmark-outline" size={14} color={c.textMuted} style={{ marginTop: 1 }} />
              <Txt v="tiny" muted style={{ flex: 1 }}>
                Before work · {feeSummary(artisan, cid)}
              </Txt>
            </Row>
            {role === 'customer' ? (
              <Button small variant="secondary" title="Request this service" style={{ marginTop: space.md }} onPress={() => router.push({ pathname: '/book/[id]', params: { id: artisan.id, categoryId: cid } })} />
            ) : null}
          </Card>
        ))}
        {artisan.skills
          .filter((s) => s.status !== 'approved')
          .map((s) => (
            <Row key={s.categoryId} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
              <Txt muted>{categoryName(s.categoryId)}</Txt>
              <Pill label={SKILL_STATUS_LABEL[s.status]} tone="neutral" />
            </Row>
          ))}
        <Txt v="small" muted style={{ marginTop: 6 }}>
          Each skill is verified separately with an in-app video of live work, matched to this person’s face.
        </Txt>
      </Section>

      {artisan.accountType !== 'individual' ? (
        <Section title={`${artisan.accountType === 'team' ? 'Team' : 'Agency'} workers`}>
          {artisan.workers.filter((w) => w.active).map((w) => (
            <Row key={w.id} gap={space.md} style={{ paddingVertical: 6 }}>
              <Avatar name={w.name} color={w.avatarColor} size={34} />
              <View style={{ flex: 1 }}>
                <Txt v="bodyStrong">{w.name}</Txt>
                <Txt v="small" muted>
                  {w.skills.filter((s) => s.status === 'approved').map((s) => categoryName(s.categoryId)).join(' · ') || 'Verification in progress'}
                </Txt>
              </View>
              {identityVerified(w.identity) ? <Icon name="finger-print-outline" size={18} color={c.success} /> : null}
            </Row>
          ))}
          <Txt v="small" muted>
            Every worker is individually identity- and skill-verified. You’ll see who is assigned before they arrive.
          </Txt>
        </Section>
      ) : null}

      <Section title="Verification">
        <Card>
          <KeyValue k="ID check" v={artisan.identity.nin === 'passed' ? 'Passed' : 'Pending'} />
          <KeyValue k="Face liveness" v={artisan.identity.liveness === 'passed' ? 'Passed' : 'Pending'} />
          <KeyValue k="Face match" v={artisan.identity.faceMatchScore ? `${Math.round(artisan.identity.faceMatchScore * 100)}% match` : 'Pending'} />
          <Divider />
          <KeyValue k="Ranking score" v={`${score.total} / 100`} strong />
        </Card>
      </Section>

      <Section title="Reviews">
        {reviews.length ? (
          reviews.slice(0, 6).map((r) => (
            <View key={r.id} style={{ paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: c.border }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt v="bodyStrong">{r.customerName}</Txt>
                <Stars value={r.rating} size={12} />
              </Row>
              <Txt v="small" muted>
                {categoryName(r.categoryId)} · {day(r.at)} · Verified Sleek Protect Pay job
              </Txt>
              <Txt style={{ marginTop: 4 }}>{r.comment}</Txt>
            </View>
          ))
        ) : (
          <Txt muted>No reviews yet. Reviews come only from jobs paid through Sleek Protect Pay.</Txt>
        )}
      </Section>
      <View style={{ marginTop: space.lg }}>
        <Banner tone="primary" icon="lock-closed" body="Contact details are never shown. Chat, agree a price and pay through Sleek to stay protected." />
      </View>
      </View>
    </Screen>
  );
}
