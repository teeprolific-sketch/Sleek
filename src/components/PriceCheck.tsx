import React, { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import type { ChatMessage, Job } from '../domain/types';
import { useStore } from '../store';
import { radius, space, useTheme } from '../theme';
import { naira } from '../utils/format';
import { Button, Icon, Row, Txt } from './ui';

type Check = NonNullable<ChatMessage['priceCheck']>;
const AMBER = '#B45309';
const AMBER_SOFT = 'rgba(245,158,11,0.12)';

/** The usual range as a bar, with the asked price shown past the end. */
function RangeBar({ check }: { check: Check }) {
  const { c } = useTheme();
  const past = Math.min(1, (check.amount - check.high) / Math.max(1, check.high));
  return (
    <View style={{ marginTop: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: 14 }}>
        <View style={{ flex: 3, height: 6, borderRadius: 3, backgroundColor: c.successSoft, borderWidth: 1, borderColor: c.success }} />
        <View style={{ flex: 1 + past * 2, height: 2, backgroundColor: c.border, marginHorizontal: 2 }} />
        <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: AMBER, borderWidth: 2, borderColor: c.card }} />
      </View>
      <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
        <Txt v="tiny" muted>
          Usual {naira(check.low)} – {naira(check.high)}
        </Txt>
        <Txt v="tiny" color={AMBER} style={{ fontWeight: '700' }}>
          Asked {naira(check.amount)}
        </Txt>
      </Row>
    </View>
  );
}

/** In the chat: Sleek's price check. The customer sees what most people pay; the artisan sees the customer was shown it. */
export function PriceCheckCard({ m, party }: { m: ChatMessage; party: 'customer' | 'artisan' }) {
  const { c } = useTheme();
  const p = m.priceCheck!;
  return (
    <View style={{ alignSelf: 'center', width: '94%', backgroundColor: c.card, borderRadius: radius.lg, padding: space.md, borderWidth: 1, borderColor: c.border, borderLeftWidth: 3, borderLeftColor: AMBER }}>
      <Row gap={6}>
        <Icon name="shield-checkmark" size={15} color={AMBER} />
        <Txt v="tiny" color={AMBER} style={{ fontWeight: '800', letterSpacing: 0.8 }}>
          SLEEK PRICE CHECK
        </Txt>
      </Row>
      <Txt v="bodyStrong" style={{ marginTop: 6 }}>
        {naira(p.amount)} is {p.overPct >= 50 ? 'well ' : ''}above the usual price
      </Txt>
      <Txt v="small" muted style={{ marginTop: 2 }}>
        {party === 'customer'
          ? `Most people pay ${naira(p.low)} – ${naira(p.high)} for ${p.trade} in ${p.place}. You don’t have to accept: counter, or ask what’s included.`
          : `The customer was shown the usual ${naira(p.low)} – ${naira(p.high)} for ${p.trade} in ${p.place}. If the job is bigger, explain what’s included.`}
      </Txt>
      <RangeBar check={p} />
    </View>
  );
}

const shown = new Set<string>();

/** Pops up once for the customer when the artisan asks for well above the usual price. */
export function PriceCheckPopup({ job, party, other }: { job: Job; party: 'customer' | 'artisan'; other: string }) {
  const { c } = useTheme();
  const latest = useStore((s) => {
    if (party !== 'customer' || job.status !== 'requested') return undefined;
    for (let i = s.messages.length - 1; i >= 0; i--) {
      const m = s.messages[i];
      if (m.jobId === job.id && m.kind === 'price_check') return m;
    }
    return undefined;
  });
  const proposePrice = useStore((s) => s.proposePrice);
  const sendMessage = useStore((s) => s.sendMessage);
  const [, redraw] = useState(0);
  if (!latest?.priceCheck || shown.has(latest.id)) return null;
  const p = latest.priceCheck;
  const close = () => {
    shown.add(latest.id);
    redraw((n) => n + 1);
  };
  const first = other.split(' ')[0];
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={{ flex: 1, justifyContent: 'center', padding: space.lg, backgroundColor: 'rgba(6,10,20,0.55)' }}>
        <View style={{ backgroundColor: c.card, borderRadius: radius.xl, padding: space.lg, maxWidth: 420, width: '100%', alignSelf: 'center' }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: AMBER_SOFT, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="shield-checkmark" size={24} color={AMBER} />
          </View>
          <Txt v="tiny" color={AMBER} style={{ fontWeight: '800', letterSpacing: 0.8, marginTop: space.md }}>
            SLEEK PRICE CHECK
          </Txt>
          <Txt v="h2" style={{ marginTop: 4 }}>
            Above the usual price
          </Txt>
          <Txt v="body" muted style={{ marginTop: 6 }}>
            {first} asked for {naira(p.amount)}. Most people pay {naira(p.low)} – {naira(p.high)} for {p.trade} in {p.place}.
          </Txt>
          <RangeBar check={p} />
          <Txt v="small" muted style={{ marginTop: space.md }}>
            You don’t have to accept. A bigger job can cost more, so ask what’s included or make a counter-offer.
          </Txt>
          <View style={{ gap: space.sm, marginTop: space.lg }}>
            <Button
              title={`Counter at ${naira(p.high)}`}
              onPress={() => {
                proposePrice(job.id, p.high);
                close();
              }}
            />
            <Button
              variant="secondary"
              title="Ask what’s included"
              onPress={() => {
                sendMessage(job.id, `Thanks. Sleek shows ${naira(p.low)} – ${naira(p.high)} is usual for this. What’s included in ${naira(p.amount)}?`);
                close();
              }}
            />
            <Pressable onPress={close} accessibilityRole="button" style={{ alignSelf: 'center', padding: 6 }}>
              <Txt v="small" muted style={{ fontWeight: '600' }}>
                Got it
              </Txt>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
