import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { AvailabilityPill, BadgeRow, JobCard } from '../../components/domain';
import { FadeIn, GradientCard, PressScale, TintIcon } from '../../components/kit';
import type { TintName } from '../../theme';
import { Banner, Card, EmptyState, Icon, IconButton, Row, Screen, Section, Stat, Txt } from '../../components/ui';
import { availabilityNow } from '../../domain/availability';
import { marketCheckEligibility } from '../../domain/marketCheck';
import { displayRating, identityVerified, trustScore } from '../../domain/trust';
import { balanceOf, useMyArtisan, useStore, useUnreadCount } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { naira } from '../../utils/format';

export default function ArtisanDashboard() {
  const { c } = useTheme();
  const me = useMyArtisan();
  const jobs = useStore((s) => s.jobs);
  const customers = useStore((s) => s.customers);
  const ledger = useStore((s) => s.ledger);
  const unread = useUnreadCount();

  const mine = useMemo(() => jobs.filter((j) => j.artisanId === me?.id), [jobs, me?.id]);
  if (!me) return null;
  const now = Date.now();
  const state = availabilityNow(jobs, me, now);
  const onJob = mine.filter((j) => j.status === 'in_progress');
  const upcoming = mine.filter((j) => j.status === 'funded').sort((a, b) => a.window.start.localeCompare(b.window.start));
  const pendingApproval = mine.filter((j) => j.status === 'proof_submitted');
  const requests = mine.filter((j) => j.status === 'requested' || j.status === 'price_agreed');
  const inEscrow = mine.filter((j) => j.escrow.state === 'held' || j.escrow.state === 'frozen').reduce((s, j) => s + j.escrow.amount, 0);
  const verified = identityVerified(me.identity);
  const hasSkill = me.skills.some((s) => s.status === 'approved') || me.workers.some((w) => w.skills.some((s) => s.status === 'approved'));
  const name = (id: string) => customers.find((x) => x.id === id)?.name;
  const quick: { label: string; icon: string; tint: TintName; to: string }[] = [
    { label: 'Live map', icon: 'map-outline', tint: 'sky', to: '/track/next' },
    { label: 'Verify a skill', icon: 'ribbon-outline', tint: 'violet', to: '/verify' },
    { label: 'Insights', icon: 'stats-chart-outline', tint: 'teal', to: '/insights' },
    me.accountType !== 'individual' ? { label: 'Team', icon: 'people-outline', tint: 'gold', to: '/team' } : { label: 'Refer & earn', icon: 'gift-outline', tint: 'green', to: '/referrals' },
  ];

  return (
    <Screen back={false}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Txt muted>{me.businessName ? me.name : 'Welcome back,'}</Txt>
          <Txt v="h1" numberOfLines={1}>
            {me.businessName ?? me.name.split(' ')[0]}
          </Txt>
        </View>
        <Pressable onPress={() => router.push('/trust-safety')} accessibilityRole="button" accessibilityLabel="How Sleek protects you" style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: c.tints.green.bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6, marginRight: space.sm }}>
          <Icon name="shield-checkmark" size={13} color={c.tints.green.fg} />
          <Txt v="tiny" color={c.tints.green.fg} style={{ fontWeight: '700' }}>
            Protected
          </Txt>
        </Pressable>
        <IconButton icon="notifications-outline" label="Notifications" badge={unread} onPress={() => router.push('/notifications')} />
      </Row>

      <FadeIn>
        <GradientCard style={{ marginTop: space.lg }} onPress={() => router.push('/earnings')}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="small" color="#C7DBF7">
              Available to withdraw
            </Txt>
            <AvailabilityPill state={state} />
          </Row>
          <Txt v="display" color="#FFFFFF" style={{ marginTop: 4 }}>
            {naira(balanceOf(ledger, me.id))}
          </Txt>
          <Row gap={6} style={{ marginTop: space.sm }}>
            <Icon name="lock-closed" size={13} color="#BFE6FB" />
            <Txt v="small" color="#DCEBFB">
              {naira(inEscrow)} protected in Sleek Protect Pay
            </Txt>
          </Row>
        </GradientCard>
      </FadeIn>

      {/* Sleek Services: always one tap away for every artisan, team and agency */}
      <PressScale onPress={() => router.push('/services-shop')} label="Sleek Services" style={{ marginTop: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: c.tints.teal.bg, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: 10 }}>
        <Icon name="storefront" size={18} color={c.tints.teal.fg} />
        <Txt v="small" style={{ flex: 1 }} numberOfLines={1}>
          <Txt v="small" color={c.tints.teal.fg} style={{ fontWeight: '700' }}>
            Sleek Services
          </Txt>
          {'  '}Buy, sell or rent tools
        </Txt>
        <Icon name="chevron-forward" size={16} color={c.tints.teal.fg} />
      </PressScale>
      {marketCheckEligibility(me).ok && !me.marketCheck ? (
        <PressScale onPress={() => router.push('/verify/market')} label="Get Market Verified" style={{ marginTop: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: c.tints.green.bg, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: 10 }}>
          <Icon name="storefront-outline" size={18} color={c.tints.green.fg} />
          <Txt v="small" style={{ flex: 1 }} numberOfLines={1}>
            <Txt v="small" color={c.tints.green.fg} style={{ fontWeight: '700' }}>
              Get Market Verified
            </Txt>
            {'  '}An agent visits your shop
          </Txt>
          <Icon name="chevron-forward" size={16} color={c.tints.green.fg} />
        </PressScale>
      ) : null}

      {me.business && !me.business.completedOnboarding ? (
        <View style={{ marginTop: space.md }}>
          <Banner tone="primary" icon="business-outline" title={`Finish setting up your ${me.accountType}`} body="Business details, workers, payout account and calendar — about 5 minutes." action="Continue setup" onAction={() => router.push('/onboarding-business')} />
        </View>
      ) : null}

      {/* Quick actions */}
      <Row style={{ marginTop: space.lg, justifyContent: 'space-between' }}>
        {quick.map((x) => (
          <PressScale key={x.label} onPress={() => router.push(x.to as never)} label={x.label} style={{ alignItems: 'center', width: 76 }}>
            <TintIcon name={x.icon} tint={x.tint} size={48} />
            <Txt v="tiny" center style={{ marginTop: 6, fontWeight: '600' }} numberOfLines={1}>
              {x.label}
            </Txt>
          </PressScale>
        ))}
      </Row>
      {!verified || !hasSkill ? (
        <View style={{ marginTop: space.md }}>
          <Banner tone="warning" icon="finger-print-outline" title="Finish verification to get jobs" body={!verified ? 'Verify your ID and face first. It takes about 3 minutes.' : 'Add proof-of-work photos for at least one skill.'} action="Continue verification" onAction={() => router.push('/verify')} />
        </View>
      ) : null}

      <Row gap={space.sm} style={{ marginTop: space.lg }}>
        <Stat label="On job" value={String(onJob.length)} icon="construct-outline" />
        <Stat label="Upcoming" value={String(upcoming.length)} icon="calendar-outline" />
        <Stat label="Requests" value={String(requests.length)} icon="mail-unread-outline" />
      </Row>

      {onJob.length ? (
        <Section title="On job now">
          {onJob.map((j) => (
            <JobCard key={j.id} job={j} counterpartName={name(j.customerId)} />
          ))}
        </Section>
      ) : null}
      {pendingApproval.length ? (
        <Section title="Pending approval">
          {pendingApproval.map((j) => (
            <JobCard key={j.id} job={j} counterpartName={name(j.customerId)} />
          ))}
        </Section>
      ) : null}
      <Section title="Upcoming" action={upcoming.length ? 'Schedule' : undefined} onAction={() => router.push('/schedule')}>
        {upcoming.length ? (
          upcoming.slice(0, 3).map((j) => <JobCard key={j.id} job={j} counterpartName={name(j.customerId)} />)
        ) : (
          <Card tone="soft">
            <Txt muted>No bookings yet.</Txt>
          </Card>
        )}
      </Section>
      <Section title="New requests" action={requests.length ? 'See all' : undefined} onAction={() => router.push('/requests')}>
        {requests.length ? (
          requests.slice(0, 3).map((j) => <JobCard key={j.id} job={j} counterpartName={name(j.customerId)} onPress={() => router.push({ pathname: '/chat/[id]', params: { id: j.id } })} />)
        ) : (
          <EmptyState icon="mail-unread-outline" title="No requests right now" body="Add work photos and verify more skills to show up in more searches." action="Improve my shop page" onAction={() => router.push('/shop-editor')} />
        )}
      </Section>

      <Section title="Your trust">
        <Card onPress={() => router.push('/insights')}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <Txt v="bodyStrong">Trust score</Txt>
              <Txt v="small" muted style={{ marginTop: 2 }}>
                ★ {displayRating(me).toFixed(1)} · {me.stats.completedJobs} paid jobs
              </Txt>
            </View>
            <Txt v="h1" color={c.primary}>
              {trustScore(me, now)}
            </Txt>
          </Row>
          <View style={{ marginTop: space.sm }}>
            <BadgeRow artisan={me} />
          </View>
        </Card>
      </Section>
    </Screen>
  );
}
