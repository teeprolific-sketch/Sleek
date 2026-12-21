import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AddressConfirm } from '../../components/AddressConfirm';
import { isPlaceholderAddress } from '../../domain/address';
import { contactOf, MeetChooser, type MeetChoice, meetFrom, meetProblem } from '../../components/arrival';
import { showMessage } from '../../components/domain';
import { Banner, Button, Card, Chip, Divider, Icon, KeyValue, Row, Screen, Section, Steps, Txt } from '../../components/ui';
import { mustPayInFull, noShowCounts } from '../../domain/arrival';
import { AUTO_RELEASE_HOURS, canFund } from '../../domain/escrow';
import { FEE_LABEL } from '../../domain/fees';
import { amountToFund, canPayNextPart, creditFor, heldPart, nextDuePart, type PartCount, partLabel, planOptions, splitParts } from '../../domain/payPlan';
import { type PaymentMethod, virtualAccountFor } from '../../services/payments';
import { useJob, useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { naira, windowLabel } from '../../utils/format';

const METHODS: { id: PaymentMethod; icon: string; title: string; body: string }[] = [
  { id: 'card', icon: 'card-outline', title: 'Debit card', body: 'Verve, Mastercard or Visa' },
  { id: 'transfer', icon: 'swap-horizontal-outline', title: 'Bank transfer', body: 'Pay into a one-time Sleek Protect Pay account' },
  { id: 'ussd', icon: 'keypad-outline', title: 'USSD', body: 'Works without data' },
];

export default function EscrowPayment() {
  const { c } = useTheme();
  const { id, next } = useLocalSearchParams<{ id: string; next?: string }>();
  const job = useJob(id);
  const artisan = useStore((s) => s.artisans.find((a) => a.id === job?.artisanId));
  const fundEscrow = useStore((s) => s.fundEscrow);
  const payNextPart = useStore((s) => s.payNextPart);
  const setJobAddress = useStore((s) => s.setJobAddress);
  const customer = useStore((s) => s.customers.find((x) => x.id === job?.customerId));
  const [parts, setParts] = useState<PartCount>(1);
  const [method, setMethod] = useState<PaymentMethod>('card');
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const setMeetPlan = useStore((s) => s.setMeetPlan);
  const [meet, setMeet] = useState<MeetChoice | null>(null);
  // 3 missed visits in 90 days: pay in full for the next 60 days.
  const fullOnly = useStore((s) => !!job && mustPayInFull(s.jobs.filter((x) => x.customerId === job.customerId && noShowCounts(x)).map((x) => x.noShow!.at), Date.now()));

  if (!job || !artisan) return <Screen title="Sleek Protect Pay">{<Txt>Not found.</Txt>}</Screen>;
  const va = virtualAccountFor(job.id);
  const price = job.pricePool.locked?.amount ?? 0;
  const credit = creditFor(job);
  const creditFee = (job.fees ?? []).find((f) => f.credit && (f.status === 'held' || f.status === 'released'));
  const total = amountToFund(job);
  const allOptions = planOptions(job);
  const options = fullOnly ? allOptions.filter((n) => n === 1) : allOptions;
  const nextMode = next === '1' && canPayNextPart(job);
  const due = nextDuePart(job);
  const split = splitParts(total, parts);
  const amount = nextMode ? due!.amount : split[0];
  const count = job.payPlan?.parts.length ?? parts;

  const meetNow = meet ?? meetFrom(job);
  // Which saved address this job uses, so "Pin my door" opens the right one.
  const savedIndex = customer?.addresses.findIndex((a) => a.label === job.address.label && a.line1 === job.address.line1) ?? -1;
  const noStreet = isPlaceholderAddress(job.address);
  const pinned = job.address.lat != null && job.address.lng != null;
  const fixAddress = (what: 'pin' | 'edit') => (savedIndex >= 0 ? router.push({ pathname: '/addresses', params: { [what]: String(savedIndex) } }) : router.push('/addresses'));
  const pay = async () => {
    if (!nextMode) {
      const m = setMeetPlan(job.id, meetNow.meet, contactOf(meetNow));
      if (!m.ok) return showMessage('Check who meets the artisan', m.error);
    }
    setConfirming(false);
    setLoading(true);
    const r = nextMode ? await payNextPart(job.id, method) : await fundEscrow(job.id, method, parts);
    setLoading(false);
    if (!r.ok) return showMessage('Payment not completed', r.error);
    router.replace({ pathname: '/job/[id]', params: { id: job.id } });
  };

  return (
    <Screen
      title="Pay into Sleek Protect Pay"
      footer={
        nextMode ? (
          <Button title={`Approve stage ${heldPart(job)!.n} & pay ${naira(amount)}`} icon="lock-closed" loading={loading} onPress={pay} />
        ) : canFund(job) ? (
          noStreet ? (
            <Button title="Add your street address" icon="location-outline" onPress={() => fixAddress('edit')} />
          ) : (
            <Button title={`Pay ${naira(amount)} into Sleek Protect Pay`} icon="lock-closed" loading={loading} onPress={() => setConfirming(true)} />
          )
        ) : job.escrow.state === 'held' || job.escrow.state === 'frozen' ? (
          <Banner tone="success" body="This job is already funded." />
        ) : (
          <Banner tone="warning" body="Agree and lock a price in the chat’s Price Pool first. Then you can pay into Sleek Protect Pay." action="Open chat" onAction={() => router.replace({ pathname: '/chat/[id]', params: { id: job.id } })} />
        )
      }
    >
      <AddressConfirm
        visible={confirming}
        title="Is this where the work is?"
        address={{ who: `Shared with ${artisan.businessName ?? artisan.name.split(' ')[0]} when you pay`, label: job.address.label, lines: [job.address.line1, `${job.address.area}, ${job.address.city}`, job.address.landmark ? `Landmark: ${job.address.landmark}` : '', pinned ? 'Door pinned on the map' : ''] }}
        note={`Paying shares this address and your number with the artisan.${(customer?.addresses.length ?? 0) > 1 ? ' Wrong one? Pick another under “Where” before you pay.' : ''}`}
        confirmLabel={`Yes, pay ${naira(amount)}`}
        onConfirm={pay}
        onChange={() => setConfirming(false)}
        onClose={() => setConfirming(false)}
        confirmDisabled={!!meetProblem(meetNow)}
      >
        <MeetChooser value={meetNow} onChange={setMeet} family={customer?.family} />
      </AddressConfirm>
      <Card tone="soft">
        <Txt v="small" muted>
          {nextMode ? `Part ${due!.n} of ${count}` : parts > 1 ? `Pay now: part 1 of ${parts}` : 'Amount to pay into Sleek Protect Pay'}
        </Txt>
        <Txt v="h1" style={{ fontSize: 34, marginTop: 4 }}>
          {naira(amount)}
        </Txt>
        <Txt v="small" muted>
          {nextMode ? `Stage ${heldPart(job)!.n} is done. Paying releases part ${heldPart(job)!.n} to the artisan, and work goes on.` : `Locked price for “${job.title}” with ${artisan.businessName ?? artisan.name}`}
        </Txt>
        {nextMode && heldPart(job)?.askNote ? (
          <Txt v="small" style={{ marginTop: 6 }}>
            “{heldPart(job)!.askNote}”
          </Txt>
        ) : null}
        <Divider />
        {!nextMode ? (
          <>
            <KeyValue k="When" v={windowLabel(job.window)} />
            <KeyValue k="Where" v={`${job.address.line1}, ${job.address.area}`} />
            {job.days && job.days > 1 ? <KeyValue k="Working days" v={String(job.days)} /> : null}
            <KeyValue k="Job price" v={naira(price)} />
            {credit ? <KeyValue k={`${creditFee ? FEE_LABEL[creditFee.type] : 'Fee'} you already paid`} v={`−${naira(credit)}`} /> : null}
            {credit ? (
              <Txt v="tiny" muted style={{ marginBottom: 4 }}>
                {artisan.businessName ?? artisan.name.split(' ')[0]} counts it towards the job, so you only pay the rest: {naira(price)} − {naira(credit)} = {naira(total)}.
              </Txt>
            ) : null}
            <KeyValue k="Sleek fee to you" v="₦0" />
            {parts > 1 ? split.map((v, i) => <KeyValue key={i} k={`Part ${i + 1} · ${partLabel({ n: i + 1 }, parts).toLowerCase()}`} v={naira(v)} strong={i === 0} />) : <KeyValue k="You pay" v={naira(amount)} strong />}
          </>
        ) : (
          job.payPlan!.parts.map((p) => <KeyValue key={p.id} k={`Part ${p.n} · ${partLabel(p, count).toLowerCase()}`} v={`${naira(p.amount)} · ${p.status === 'released' ? 'paid to artisan' : p.status === 'held' ? 'protected' : p.id === due!.id ? 'paying now' : 'later'}`} strong={p.id === due!.id} />)
        )}
      </Card>

      {!nextMode && canFund(job) && !noStreet && !pinned ? (
        <View style={{ marginTop: space.md }}>
          <Banner tone="info" icon="location-outline" title="Pin your exact door" body="Artisans find the right gate first time, and check in only when they’re really there." action="Pin it" onAction={() => fixAddress('pin')} />
        </View>
      ) : null}

      {!nextMode && canFund(job) && (customer?.addresses.length ?? 0) > 1 ? (
        <Section title="Where">
          <Row wrap gap={8}>
            {customer!.addresses.map((a, i) => {
              const on = a.line1 === job.address.line1 && a.label === job.address.label;
              return <Chip key={`${a.label}${i}`} icon="location-outline" label={a.label} selected={on} onPress={() => { const r = setJobAddress(job.id, i); if (!r.ok) showMessage('Not changed', r.error); }} />;
            })}
          </Row>
        </Section>
      ) : null}

      {!nextMode && canFund(job) && fullOnly && allOptions.length > 1 ? (
        <View style={{ marginTop: space.md }}>
          <Banner tone="info" icon="wallet-outline" title="Pay in full for now" body="After 3 missed visits in 90 days, paying in parts is paused for 60 days." />
        </View>
      ) : null}

      {!nextMode && canFund(job) && options.length > 1 ? (
        <Section title="How do you want to pay?">
          {options.map((n) => {
            const on = parts === n;
            const sp = splitParts(total, n);
            return (
              <Pressable key={n} onPress={() => setParts(n)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={{ borderWidth: on ? 2 : 1, borderColor: on ? c.primary : c.border, borderRadius: radius.md, padding: space.md, marginBottom: space.sm, backgroundColor: on ? c.primarySoft : c.card }}>
                <Row gap={space.md}>
                  <Icon name={n === 1 ? 'wallet-outline' : 'layers-outline'} color={c.primary} />
                  <View style={{ flex: 1 }}>
                    <Txt v="bodyStrong">{n === 1 ? 'Pay in full' : `Pay in ${n} parts`}</Txt>
                    <Txt v="small" muted>
                      {n === 1 ? `${naira(total)} now` : `${naira(sp[0])} to start, then bit by bit as you approve each stage`}
                    </Txt>
                  </View>
                  <Icon name={on ? 'radio-button-on' : 'ellipse-outline'} color={on ? c.primary : c.textMuted} />
                </Row>
              </Pressable>
            );
          })}
          <Txt v="tiny" muted>
            You pay small small, and release small small. No interest, no extra charge. Works for any job, even one day.
          </Txt>
        </Section>
      ) : null}

      <Section title="How your money is protected">
        <Steps
          current={nextMode ? 3 : 1}
          steps={parts > 1 || nextMode ? [
            'Price agreed in chat',
            'You pay part 1 into Sleek Protect Pay. The artisan can see it’s there, but can’t take it',
            'The artisan does that stage. You check it',
            'You approve the stage: its part goes to the artisan. Then you pay the next part',
            'Work pauses until the next part is protected',
            `Last stage: review the proof and approve. No reply in ${AUTO_RELEASE_HOURS[job.size]}h = auto-release`,
          ] : [
            'Price agreed in chat',
            'You pay into Sleek Protect Pay: the money is protected and doesn’t go to the artisan yet',
            'Your address is shared and the artisan does the job',
            'You review the proof of work and approve',
            `Money is released. No reply in ${AUTO_RELEASE_HOURS[job.size]}h = auto-release`,
          ]}
        />
      </Section>

      {parts > 1 || nextMode ? (
        <Card style={{ marginTop: space.md }}>
          <Txt v="bodyStrong">Nobody runs away with the money</Txt>
          {[
            ['lock-closed-outline', 'The artisan only gets a part once you approve that stage.'],
            ['pause-circle-outline', 'No next stage until its part is protected, so they never work unpaid.'],
            ['notifications-outline', 'Unpaid part? Reminders, new bookings wait, then Sleek follows up.'],
            ['shield-checkmark-outline', 'Work stopped? Open a dispute and the protected part comes back to you.'],
          ].map(([icon, text]) => (
            <Row key={icon} gap={space.sm} style={{ marginTop: space.sm, alignItems: 'flex-start' }}>
              <Icon name={icon} size={18} color={c.primary} />
              <Txt v="small" style={{ flex: 1 }}>
                {text}
              </Txt>
            </Row>
          ))}
        </Card>
      ) : null}

      <Section title="Payment method">
        {METHODS.map((m) => (
          <Pressable
            key={m.id}
            onPress={() => setMethod(m.id)}
            accessibilityRole="radio"
            accessibilityState={{ checked: method === m.id }}
            style={{ borderWidth: method === m.id ? 2 : 1, borderColor: method === m.id ? c.primary : c.border, borderRadius: radius.md, padding: space.md, marginBottom: space.sm, backgroundColor: c.card }}
          >
            <Row gap={space.md}>
              <Icon name={m.icon} color={c.primary} />
              <View style={{ flex: 1 }}>
                <Txt v="bodyStrong">{m.title}</Txt>
                <Txt v="small" muted>
                  {m.body}
                </Txt>
              </View>
              <Icon name={method === m.id ? 'radio-button-on' : 'ellipse-outline'} color={method === m.id ? c.primary : c.textMuted} />
            </Row>
          </Pressable>
        ))}
        {method === 'transfer' ? (
          <Card tone="soft">
            <KeyValue k="Bank" v={va.bank} />
            <KeyValue k="Account number" v={va.accountNumber} strong />
            <KeyValue k="Account name" v={va.accountName} />
            <Txt v="small" muted style={{ marginTop: 6 }}>
              This account is unique to this job and expires in {va.expiresInMin} minutes. Never pay into an artisan’s personal account.
            </Txt>
          </Card>
        ) : null}
      </Section>
      <View style={{ marginTop: space.lg }}>
        <Banner tone="primary" icon="information-circle-outline" body="Cancel before work starts: full refund if 24h+ before the job, 90% if later. Once work starts, use a dispute instead." />
      </View>
    </Screen>
  );
}

