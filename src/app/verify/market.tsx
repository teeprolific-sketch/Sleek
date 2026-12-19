import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { showMessage } from '../../components/domain';
import { FadeIn, GradientCard, TintIcon } from '../../components/kit';
import { Banner, Button, Chip, Field, Icon, Row, Screen, Section, Txt } from '../../components/ui';
import { checkSlots, MARKET_CHECK_MINUTES, marketCheckEligibility } from '../../domain/marketCheck';
import { useMyArtisan, useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { DEMO_CAPTURE } from '../../utils/demo';
import { day, time } from '../../utils/format';

const STEPS = [
  { icon: 'card-outline', tint: 'sky' as const, text: 'Show the ID you verified with' },
  { icon: 'construct-outline', tint: 'gold' as const, text: 'Have the tools of your trade ready' },
  { icon: 'hand-left-outline', tint: 'green' as const, text: 'Do a short task in front of a Sleek agent' },
];

/** Optional in-person "Market Verified" check: a Sleek agent visits the artisan's own shop, stall or workshop (Lagos first). */
export default function MarketCheckScreen() {
  const { c } = useTheme();
  const me = useMyArtisan();
  const book = useStore((s) => s.bookMarketCheck);
  const cancel = useStore((s) => s.cancelMarketCheck);
  const record = useStore((s) => s.recordMarketCheck);
  const [placeName, setPlaceName] = useState('');
  const [area, setArea] = useState(me?.area ?? '');
  const [slot, setSlot] = useState<string | null>(null);
  const slots = useMemo(() => checkSlots(new Date(), 4), []);
  if (!me) return null;
  const mc = me.marketCheck;
  const el = marketCheckEligibility(me);
  const booked = mc?.status === 'booked' ? mc.place : undefined;

  const onBook = () => {
    if (!slot) return showMessage('Pick a time', 'Choose a day and time that works for you.');
    const r = book({ name: placeName, area }, slot);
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
                A Sleek agent visits your shop or workshop. {MARKET_CHECK_MINUTES} minutes, free. Customers see the badge and you rank higher.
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
          <Banner tone="success" icon="checkmark-circle" title="You’re Market Verified" body={`Checked at ${mc.place?.name ?? 'your workshop'} · ${day(mc.checkedAt ?? mc.slot)}. The badge is on your profile.`} />
        </View>
      ) : booked && mc ? (
        <Section title="Your booking">
          <View style={{ backgroundColor: c.card, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, padding: space.md, gap: space.sm }}>
            <Row gap={space.md}>
              <TintIcon name="location" tint="sky" size={44} />
              <View style={{ flex: 1 }}>
                <Txt v="bodyStrong">{booked.name}</Txt>
                <Txt v="small" muted>
                  {booked.area}, Lagos · the agent comes to you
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
              <Button small style={{ flex: 1 }} variant="ghost" title="Cancel booking" onPress={() => cancel()} />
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
          <Section title="Where should the agent come?">
            <Field label="Shop, stall or workshop" placeholder="e.g. Stall 14, Ladipo Market" value={placeName} onChangeText={setPlaceName} />
            <Field label="Area" placeholder="e.g. Mushin" value={area} onChangeText={setArea} />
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
