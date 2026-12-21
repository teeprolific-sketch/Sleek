import { router } from 'expo-router';
import { Select } from '../../components/Select';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { showMessage } from '../../components/domain';
import { Banner, Button, Card, Field, Icon, ListItem, Pill, Row, Screen, Section, Stat, Txt } from '../../components/ui';
import { heldNoShows } from '../../domain/arrival';
import { COMMISSION_RATE, TRUSTED_COMMISSION_RATE } from '../../domain/escrow';
import { describeSchedule } from '../../domain/payouts';
import { isTrusted } from '../../domain/trust';
import type { LedgerEntry } from '../../domain/types';
import { balanceOf, useMyArtisan, useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { day, naira, time } from '../../utils/format';

type Filter = 'all' | 'in' | 'out';
const TYPE_LABEL: Record<LedgerEntry['type'], string> = {
  escrow_release: 'Job payment',
  tip: 'Tip',
  sale: 'Sale',
  referral_bonus: 'Referral bonus',
  cancellation_fee: 'Cancellation or no-show',
  payout: 'Payout',
  payout_reversal: 'Payout returned',
  fee_release: 'Fee (after commission)',
  delivery_fee: 'Delivery fee (after commission)',
  no_show_reversal: 'No-show reversed on appeal',
  no_show_payout: 'No-show payment (after commission)',
};

/** Earnings & payout dashboard. */
export default function Earnings() {
  const { c } = useTheme();
  const me = useMyArtisan();
  const ledgerAll = useStore((s) => s.ledger);
  const payoutsAll = useStore((s) => s.payouts);
  const jobs = useStore((s) => s.jobs);
  const requestPayout = useStore((s) => s.requestPayout);
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const ledger = useMemo(() => ledgerAll.filter((l) => l.artisanId === me?.id), [ledgerAll, me?.id]);
  const payouts = useMemo(() => payoutsAll.filter((p) => p.artisanId === me?.id), [payoutsAll, me?.id]);
  if (!me) return null;

  const balance = balanceOf(ledgerAll, me.id);
  const mine = jobs.filter((j) => j.artisanId === me.id);
  const held = mine.filter((j) => j.escrow.state === 'held' || j.escrow.state === 'frozen');
  const pending = held.reduce((s, j) => s + j.escrow.amount, 0);
  const awaitingApproval = mine.filter((j) => j.status === 'proof_submitted').reduce((s, j) => s + j.escrow.amount, 0);
  const totalEarned = ledger.filter((l) => l.amount > 0 && l.type !== 'payout_reversal').reduce((s, l) => s + l.amount, 0);
  // No commission on no-show money still on hold, or returned to the customer after an appeal.
  const commission = mine.filter((j) => j.noShow?.payout?.status !== 'held' && j.noShow?.payout?.status !== 'returned').reduce((s, j) => s + (j.escrow.commission ?? 0), 0);
  const tips = ledger.filter((l) => l.type === 'tip').reduce((s, l) => s + l.amount, 0);
  const referral = ledger.filter((l) => l.type === 'referral_bonus').reduce((s, l) => s + l.amount, 0);
  const paidOut = payouts.filter((p) => p.status !== 'failed').reduce((s, p) => s + p.amount, 0);
  const trusted = isTrusted(me, Date.now());
  const rate = trusted ? TRUSTED_COMMISSION_RATE : COMMISSION_RATE;
  const net = (gross: number) => Math.round(gross * (1 - rate));
  const nextRelease = mine
    .filter((j) => j.status === 'proof_submitted' && j.proof?.autoReleaseAt)
    .sort((a, b) => a.proof!.autoReleaseAt.localeCompare(b.proof!.autoReleaseAt))[0];
  const lastPayout = payouts[0];
  const noShowHeld = heldNoShows(jobs, me.id);
  const noShowHeldTotal = noShowHeld.reduce((t, j) => t + j.noShow!.payout!.amount, 0);
  const shown = ledger.filter((l) => (filter === 'all' ? true : filter === 'in' ? l.amount > 0 : l.amount < 0));

  const withdraw = async () => {
    const n = Number(amount.replace(/\D/g, '')) || balance;
    setLoading(true);
    const r = await requestPayout(n);
    setLoading(false);
    if (!r.ok) return showMessage('Payout not sent', r.error);
    setAmount('');
  };

  return (
    <Screen title="Earnings & payouts" back={false} right={<Pressable onPress={() => router.push('/payout-settings')} hitSlop={8} accessibilityLabel="Payout settings"><Icon name="settings-outline" /></Pressable>}>
      <Card style={{ backgroundColor: c.heroBg, borderColor: c.heroBg }}>
        <Txt v="small" color={c.heroMuted}>
          Available to withdraw
        </Txt>
        <Txt v="h1" color={c.heroText} style={{ fontSize: 34 }}>
          {naira(balance)}
        </Txt>
        <Txt v="small" color={c.heroMuted}>
          {me.payoutAccount ? `${me.payoutAccount.bankName} ••${me.payoutAccount.accountNumberLast4}` : 'No payout account yet'} · {describeSchedule(me.payoutSchedule)}
        </Txt>
      </Card>

      <Section title="How your money moves">
        <Card style={{ gap: space.md }}>
          {(
            [
              ['lock-closed-outline', 'In Sleek Protect Pay', naira(net(pending)), held.length ? `${held.length} job${held.length === 1 ? '' : 's'}. Released when the customer approves${nextRelease ? `, or automatically by ${day(nextRelease.proof!.autoReleaseAt)} ${time(nextRelease.proof!.autoReleaseAt)} for “${nextRelease.title}”` : ''}.` : 'Nothing in Sleek Protect Pay right now.', c.warning],
              ...(noShowHeld.length ? ([['time-outline', 'No-show money on hold', naira(noShowHeldTotal), `Yours on ${day(noShowHeld[0].noShow!.payout!.releaseAt)}${noShowHeld.length > 1 ? ` (first of ${noShowHeld.length})` : ''}, after the customer’s 14 days to appeal. Comes back only if they win.`, c.warning]] as const) : []),
              ['wallet-outline', 'Available to withdraw', naira(balance), 'Yours now. Withdraw any time, or let your payout schedule send it.', c.success],
              ['arrow-down-circle-outline', 'Paid to your bank', naira(paidOut), lastPayout ? `Last payout ${naira(lastPayout.amount)} on ${day(lastPayout.requestedAt)}: ${lastPayout.status === 'paid' ? 'arrived' : lastPayout.status === 'failed' ? 'failed, the money is back in your balance' : 'on its way'}.` : 'Payouts usually arrive within minutes. Some banks take up to a few hours.', c.primary],
            ] as const
          ).map(([icon, title, value, note, color], i, all) => (
            <Row key={title} gap={space.md} style={{ alignItems: 'flex-start' }}>
              <View style={{ alignItems: 'center' }}>
                <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={icon} size={18} color={color} />
                </View>
                {i < all.length - 1 ? <View style={{ width: 2, height: 22, backgroundColor: c.border, marginTop: 4 }} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt v="bodyStrong">{title}</Txt>
                  <Txt v="bodyStrong">{value}</Txt>
                </Row>
                <Txt v="small" muted>
                  {note}
                </Txt>
              </View>
            </Row>
          ))}
        </Card>
      </Section>

      <Row gap={space.sm} style={{ marginTop: space.sm }}>
        <Stat label="Pending in Sleek Protect Pay (before 20%)" value={naira(pending)} icon="lock-closed-outline" />
        <Stat label="Total earned" value={naira(totalEarned)} icon="trending-up-outline" />
      </Row>
      <Row gap={space.sm} style={{ marginTop: space.sm }}>
        <Stat label="Commission paid" value={naira(commission)} icon="pie-chart-outline" />
        <Stat label="Tips received" value={naira(tips)} icon="gift-outline" />
        <Stat label="Paid out" value={naira(paidOut)} icon="arrow-down-circle-outline" />
      </Row>

      <Section title="Pending breakdown">
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt>Waiting for customer approval</Txt>
            <Txt v="bodyStrong">{naira(awaitingApproval)}</Txt>
          </Row>
          <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
            <Txt>Booked, work not finished</Txt>
            <Txt v="bodyStrong">{naira(pending - awaitingApproval)}</Txt>
          </Row>
          <Txt v="small" muted style={{ marginTop: space.sm }}>
            You receive {Math.round((1 - rate) * 100)}% of each job when it’s released (Sleek commission {Math.round(rate * 100)}%). Tips{referral ? ' and referral bonuses' : ''} are 100% yours.
          </Txt>
        </Card>
      </Section>

      <Section title="Withdraw">
        {me.payoutAccount?.verified ? (
          <>
            <Field placeholder={`Amount (max ${naira(balance)})`} keyboardType="number-pad" value={amount} onChangeText={setAmount} hint="Leave empty to withdraw everything." />
            <Button title="Withdraw to bank" icon="arrow-down-circle-outline" loading={loading} disabled={balance < 1000} onPress={withdraw} />
          </>
        ) : (
          <Banner tone="warning" body="Add a bank account in your name to receive payouts." action="Add payout account" onAction={() => router.push('/payout-account')} />
        )}
        <ListItem icon="calendar-outline" title="Payout settings" subtitle={describeSchedule(me.payoutSchedule)} onPress={() => router.push('/payout-settings')} />
      </Section>

      <Section title="Transactions">
        <Select label="Show" options={[{ value: 'all', label: 'All transactions' }, { value: 'in', label: 'Money in' }, { value: 'out', label: 'Payouts' }]} value={filter} onChange={(v) => setFilter(v as typeof filter)} />
        {shown.length ? (
          shown.map((l) => (
            <ListItem
              key={l.id}
              icon={l.amount > 0 ? (l.type === 'tip' ? 'gift-outline' : 'arrow-down-outline') : 'arrow-up-outline'}
              title={l.note}
              subtitle={`${day(l.at)} · ${TYPE_LABEL[l.type]}`}
              onPress={l.jobId ? () => router.push({ pathname: '/job/[id]', params: { id: l.jobId! } }) : undefined}
              right={
                <Txt v="bodyStrong" color={l.amount > 0 ? c.success : c.text}>
                  {l.amount > 0 ? '+' : ''}
                  {naira(l.amount)}
                </Txt>
              }
            />
          ))
        ) : (
          <Txt muted>Nothing here yet. Your first payment released from Sleek Protect Pay will show up here.</Txt>
        )}
      </Section>

      {payouts.length ? (
        <Section title="Payout history">
          {payouts.map((p) => (
            <Row key={p.id} style={{ justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.border }}>
              <View>
                <Txt>{naira(p.amount)}</Txt>
                <Txt v="small" muted>
                  {day(p.requestedAt)}
                </Txt>
              </View>
              <Pill label={p.status} tone={p.status === 'paid' ? 'success' : p.status === 'failed' ? 'danger' : 'warning'} />
            </Row>
          ))}
        </Section>
      ) : null}
      <View style={{ height: space.lg, borderRadius: radius.md }} />
    </Screen>
  );
}
