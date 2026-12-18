import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Linking, View } from 'react-native';
import { showMessage } from '../../components/domain';
import { FadeIn, GradientCard, PressScale, TintIcon } from '../../components/kit';
import { Banner, Button, Chip, Icon, Row, Screen, Section, Txt } from '../../components/ui';
import { CHECK_POINTS, checkPoint, checkSlots, MARKET_CHECK_MINUTES, marketCheckEligibility } from '../../domain/marketCheck';
import { useMyArtisan, useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { DEMO_CAPTURE } from '../../utils/demo';
import { day, time } from '../../utils/format';

const STEPS = [
  { icon: 'card-outline', tint: 'sky' as const, text: 'Show the ID you verified with' },
  { icon: 'construct-outline', tint: 'gold' as const, text: 'Bring the tools of your trade' },
  { icon: 'hand-left-outline', tint: 'green' as const, text: 'Do a short task in front of a Sleek agent' },
];

/** Optional in-person "Market Verified" check at a Sleek hub in a Lagos market. */
export default function MarketCheckScreen() {
  const { c } = useTheme();
  const me = useMyArtisan();
  const book = useStore((s) => s.bookMarketCheck);
  const cancel = useStore((s) => s.cancelMarketCheck);
  const record = useStore((s) => s.recordMarketCheck);
  const [hub, setHub] = useState(CHECK_POINTS[0].id);
  const [slot, setSlot] = useState<string | null>(null);
  const slots = useMemo(() => checkSlots(checkPoint(hub)!, new Date(), 4), [hub]);
  if (!me) return null;
  const mc = me.marketCheck;
  const el = marketCheckEligibility(me);
  const booked = mc?.status === 'booked' ? checkPoint(mc.pointId) : undefined;

  const onBook = () => {
    if (!slot) return showMessage('Pick a time', 'Choose a day and time that works for you.');
    const r = book(hub, slot);
    if (!r.ok) showMessage('Not booked', r.error);
  };

  return (
    <Screen
      title="In-person check"
      subtitle="Lagos · optional"
      footer={!mc || mc.status === 'failed' ? el.ok ? <Button title={slot ? `Book ${day(slot)}, ${time(slot)}` : 'Pick a time'} icon="calendar-outline" disabled={!slot} onPress={onBook} /> : undefined : undefined}
    >
      <FadeIn>
        <GradientCard>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1, paddingRight: space.md }}>
              <Txt v="h2" color="#FFFFFF">
                Get Market Verified
              </Txt>
              <Txt v="small" color="#DCEBFB" style={{ marginTop: 6 }}>
                Meet a Sleek agent at a market hub. {MARKET_CHECK_MINUTES} minutes, free. Customers see the badge and you rank higher.
              </Txt>
            </View>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="storefront" size={26} color="#FFFFFF" />
            </View>
          </Row>
          <Row gap={6} style={{ marginTop: space.md, alignSelf: 'flex-start', backgroundColor: '#DCFCE7', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 }}>
            <Icon name="storefront" size={12} color="#15803D" />
            <Txt v="tiny" color="#15803D" style={{ fontWeight: '700' }}>
              MARKET VERIFIED
            </Txt>
          </Row>
        </GradientCard>
      </FadeIn>

      <View style={{ marginTop: space.lg, gap: space.sm }}>
        {STEPS.map((s) => (
          <Row key={s.text} gap={space.md}>
            <TintIcon name={s.icon} tint={s.tint} size={36} />
            <Txt style={{ flex: 1 }}>{s.text}</Txt>
          </Row>
        ))}
      </View>

      {mc?.status === 'passed' ? (
        <View style={{ marginTop: space.lg }}>
          <Banner tone="success" icon="checkmark-circle" title="You’re Market Verified" body={`Checked at ${checkPoint(mc.pointId)?.name ?? 'a Sleek hub'} · ${day(mc.checkedAt ?? mc.slot)}. The badge is on your profile.`} />
        </View>
      ) : booked && mc ? (
        <Section title="Your booking">
          <View style={{ backgroundColor: c.card, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, padding: space.md, gap: space.sm }}>
            <Row gap={space.md}>
              <TintIcon name="location" tint="sky" size={44} />
              <View style={{ flex: 1 }}>
                <Txt v="bodyStrong">{booked.name}</Txt>
                <Txt v="small" muted>
                  {booked.market}, {booked.area}
                </Txt>
              </View>
            </Row>
            <Row gap={6}>
              <Icon name="calendar-outline" size={15} color={c.primary} />
              <Txt v="bodyStrong">
                {day(mc.slot)}, {time(mc.slot)}
              </Txt>
            </Row>
            <Row gap={space.sm}>
              <Button small style={{ flex: 1 }} variant="secondary" title="Directions" icon="navigate-outline" onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${booked.market}, ${booked.area}, Lagos`)}`)} />
              <Button small style={{ flex: 1 }} variant="ghost" title="Cancel" onPress={() => cancel()} />
            </Row>
          </View>
          {DEMO_CAPTURE ? (
            <Button style={{ marginTop: space.md }} variant="ghost" title="Demo: the agent passes you" icon="checkmark-done-outline" onPress={() => record(me.id, true, undefined, 'Demo agent')} />
          ) : null}
        </Section>
      ) : !el.ok ? (
        <View style={{ marginTop: space.lg }}>
          <Banner tone="info" icon="information-circle-outline" body={el.reason!} action={me.identity.faceMatch !== 'passed' ? 'Continue verification' : undefined} onAction={() => router.push('/verify')} />
        </View>
      ) : (
        <>
          <Section title="Choose a hub">
            {CHECK_POINTS.map((p) => {
              const on = p.id === hub;
              return (
                <PressScale
                  key={p.id}
                  onPress={() => {
                    setHub(p.id);
                    setSlot(null);
                  }}
                  label={p.name}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, marginBottom: space.sm, borderRadius: radius.lg, borderWidth: on ? 2 : 1, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.card }}
                >
                  <Icon name="location-outline" size={20} color={on ? c.primary : c.textMuted} />
                  <View style={{ flex: 1 }}>
                    <Txt v="bodyStrong">{p.market}</Txt>
                    <Txt v="small" muted>
                      {p.area} · {p.hours.start}am–{p.hours.end - 12}pm
                    </Txt>
                  </View>
                  {on ? <Icon name="checkmark-circle" size={20} color={c.primary} /> : null}
                </PressScale>
              );
            })}
          </Section>
          <Section title="Pick a time">
            <Row wrap gap={8}>
              {slots.map((d) => (
                <Chip key={d.toISOString()} label={`${day(d.toISOString())} · ${time(d.toISOString())}`} selected={slot === d.toISOString()} onPress={() => setSlot(d.toISOString())} />
              ))}
            </Row>
          </Section>
        </>
      )}
    </Screen>
  );
}
