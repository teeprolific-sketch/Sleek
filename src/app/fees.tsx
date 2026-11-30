import React, { useState } from 'react';
import { View } from 'react-native';
import { showMessage } from '../components/domain';
import { Banner, Button, Card, Field, Row, Screen, Section, Txt } from '../components/ui';
import { category, defaultFeeType } from '../data/categories';
import { FEE_LABEL, tradeFees } from '../domain/fees';
import type { TradeFees } from '../domain/types';
import { useMyArtisan, useStore } from '../store';
import { space } from '../theme';
import { naira } from '../utils/format';

/** Artisans set their own fees per trade. Sleek never sets a fixed fee. */
export default function Fees() {
  const me = useMyArtisan();
  const tradeFeeTypes = useStore((s) => s.platformConfig?.tradeFeeTypes);
  const rate = useStore((s) => s.platformConfig?.commissionRate ?? 0.2);
  if (!me) return null;
  const trades = [...new Set([...me.skills, ...me.workers.flatMap((w) => w.skills)].filter((k) => k.status === 'approved').map((k) => k.categoryId))];
  return (
    <Screen title="Your fees" subtitle="You set every amount">
      <Banner tone="primary" icon="information-circle-outline" body={`Booking fee: paid by the customer after you accept, before the chat opens (₦0 = no booking fee). Inspection and consultancy fees: you ask for them in the chat when a job needs one, and agree the amount with the customer. Sleek keeps ${Math.round(rate * 100)}% of every fee and job payment.`} />
      <Section title="Your trades">
        {trades.length ? trades.map((id) => <TradeFeeCard key={id} categoryId={id} current={tradeFees(me, id)} usual={tradeFeeTypes?.[id] ?? defaultFeeType(id)} rate={rate} />) : <Txt muted>Verify a skill first. Each verified trade has its own fees.</Txt>}
      </Section>
    </Screen>
  );
}

function TradeFeeCard({ categoryId, current, usual, rate }: { categoryId: string; current: TradeFees; usual: string; rate: number }) {
  const setFees = useStore((s) => s.setArtisanFees);
  const [booking, setBooking] = useState(String(current.booking || ''));
  const [inspection, setInspection] = useState(String(current.inspection ?? ''));
  const [consultancy, setConsultancy] = useState(String(current.consultancy ?? ''));
  const n = (v: string) => Number(v.replace(/\D/g, '')) || 0;
  const save = () => {
    const r = setFees(categoryId, { booking: n(booking), inspection: n(inspection) || undefined, consultancy: n(consultancy) || undefined });
    showMessage(r.ok ? 'Saved' : 'Not saved', r.ok ? `${category(categoryId).name}: ${n(booking) ? `${naira(n(booking))} booking fee` : 'no booking fee'}.` : r.error);
  };
  return (
    <Card style={{ marginBottom: space.sm }}>
      <Txt v="bodyStrong">{category(categoryId).name}</Txt>
      <Txt v="tiny" muted>
        Jobs in this trade usually start with: {FEE_LABEL[usual as keyof typeof FEE_LABEL].toLowerCase()}
      </Txt>
      <View style={{ marginTop: space.sm }}>
        <Field label="Booking fee (₦, before chat)" value={booking} onChangeText={setBooking} keyboardType="number-pad" placeholder="0 = no booking fee" hint={n(booking) ? `You receive ${naira(Math.round(n(booking) * (1 - rate)))}.` : undefined} />
        <Row gap={space.sm}>
          <View style={{ flex: 1 }}>
            <Field label="Usual inspection fee (₦)" value={inspection} onChangeText={setInspection} keyboardType="number-pad" placeholder="e.g. 5000" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Usual consultancy fee (₦)" value={consultancy} onChangeText={setConsultancy} keyboardType="number-pad" placeholder="e.g. 10000" />
          </View>
        </Row>
      </View>
      <Button small title="Save" onPress={save} />
    </Card>
  );
}
