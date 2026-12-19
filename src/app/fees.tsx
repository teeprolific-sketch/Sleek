import React, { useState } from 'react';
import { View } from 'react-native';
import { showMessage } from '../components/domain';
import { Banner, Button, Card, Chip, Field, Icon, Row, Screen, Section, Toggle, Txt } from '../components/ui';
import { category } from '../data/categories';
import { DEFAULT_FEE_CAPS, REQUEST_KINDS, tradeFees } from '../domain/fees';
import type { FeeRule, RequestKind, TradeFees } from '../domain/types';
import { useMyArtisan, useStore } from '../store';
import { radius, space, useTheme } from '../theme';
import { naira } from '../utils/format';

const TYPES: { id: FeeRule['type']; label: string }[] = [
  { id: 'none', label: 'Nothing' },
  { id: 'booking', label: 'Booking' },
  { id: 'inspection', label: 'Inspection' },
  { id: 'consultancy', label: 'Consultation' },
];

/**
 * Fees before work. For each kind of request the artisan decides what the
 * customer pays before anything happens. Sleek sets the limits.
 */
export default function Fees() {
  const me = useMyArtisan();
  const rate = useStore((s) => s.platformConfig?.commissionRate ?? 0.2);
  const caps = { ...DEFAULT_FEE_CAPS, ...useStore((s) => s.platformConfig?.feeCaps) };
  if (!me) return null;
  const trades = [...new Set([...me.skills, ...me.workers.flatMap((w) => w.skills)].filter((k) => k.status === 'approved').map((k) => k.categoryId))];
  return (
    <Screen title="Fees before work" subtitle="You decide, per kind of request">
      <Banner tone="primary" icon="shield-checkmark-outline" body={`The customer pays this before anything happens: after you accept, before the chat opens. It's protected in Sleek Protect Pay. Sleek keeps ${Math.round(rate * 100)}% of every fee.`} />
      <Txt v="tiny" muted style={{ marginTop: space.sm }}>
        Sleek’s limits: booking up to {naira(caps.booking)} · inspection {naira(caps.inspection)} · consultation {naira(caps.consultancy)}
      </Txt>
      <Section title="Your trades">
        {trades.length ? trades.map((id) => <TradeFeeCard key={id} categoryId={id} current={tradeFees(me, id)} rate={rate} />) : <Txt muted>Verify a skill first. Each verified trade has its own fees.</Txt>}
      </Section>
    </Screen>
  );
}

type Draft = { type: FeeRule['type']; amount: string; credit: boolean };

function initial(current: TradeFees): Record<RequestKind, Draft> {
  const out = {} as Record<RequestKind, Draft>;
  for (const k of REQUEST_KINDS) {
    const r = current.byKind?.[k.id];
    out[k.id] = r ? { type: r.type, amount: r.amount ? String(r.amount) : '', credit: !!r.credit } : current.booking > 0 && !current.byKind ? { type: 'booking', amount: String(current.booking), credit: false } : { type: 'none', amount: '', credit: false };
  }
  return out;
}

function TradeFeeCard({ categoryId, current, rate }: { categoryId: string; current: TradeFees; rate: number }) {
  const { c } = useTheme();
  const setFees = useStore((s) => s.setArtisanFees);
  const [rules, setRules] = useState(() => initial(current));
  const n = (v: string) => Number(v.replace(/\D/g, '')) || 0;
  const patch = (k: RequestKind, p: Partial<Draft>) => setRules((r) => ({ ...r, [k]: { ...r[k], ...p } }));
  const save = () => {
    const byKind = Object.fromEntries(REQUEST_KINDS.map((k) => [k.id, { type: rules[k.id].type, amount: rules[k.id].type === 'none' ? 0 : n(rules[k.id].amount), credit: rules[k.id].credit }])) as Record<RequestKind, FeeRule>;
    const r = setFees(categoryId, { booking: 0, inspection: current.inspection, consultancy: current.consultancy, byKind });
    showMessage(r.ok ? 'Saved' : 'Not saved', r.ok ? `${category(categoryId).name}: fees before work updated.` : r.error);
  };
  return (
    <Card style={{ marginBottom: space.sm }}>
      <Row gap={8}>
        <Icon name={category(categoryId).icon} size={18} color={c.primary} />
        <Txt v="bodyStrong">{category(categoryId).name}</Txt>
      </Row>
      {REQUEST_KINDS.map((k, i) => {
        const r = rules[k.id];
        return (
          <View key={k.id} style={{ paddingTop: space.md, marginTop: i ? space.md : space.sm, borderTopWidth: i ? 1 : 0, borderTopColor: c.border, gap: 8 }}>
            <Row gap={8}>
              <Icon name={k.icon} size={16} color={c.textMuted} />
              <Txt v="small" style={{ fontWeight: '700' }}>
                {k.label}
              </Txt>
            </Row>
            <Row wrap gap={6}>
              {TYPES.map((t) => (
                <Chip key={t.id} label={t.label} selected={r.type === t.id} onPress={() => patch(k.id, { type: t.id, amount: t.id === 'none' ? '' : r.amount || String(t.id === 'booking' ? 2000 : t.id === 'inspection' ? (current.inspection ?? 5000) : (current.consultancy ?? 10000)) })} />
              ))}
            </Row>
            {r.type !== 'none' ? (
              <Row gap={space.md} style={{ alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Field value={r.amount} onChangeText={(v) => patch(k.id, { amount: v })} keyboardType="number-pad" placeholder="₦" accessibilityLabel={`${k.label} fee amount`} hint={n(r.amount) ? `You receive ${naira(Math.round(n(r.amount) * (1 - rate)))}` : undefined} style={{ borderRadius: radius.md }} />
                </View>
                <View style={{ alignItems: 'center', gap: 4, marginBottom: space.md, width: 108 }}>
                  <Toggle value={r.credit} onChange={(v) => patch(k.id, { credit: v })} label="Counts towards the job price" />
                  <Txt v="tiny" muted center>
                    Off the price
                  </Txt>
                </View>
              </Row>
            ) : null}
          </View>
        );
      })}
      <Button small title="Save" onPress={save} style={{ marginTop: space.sm }} />
    </Card>
  );
}
