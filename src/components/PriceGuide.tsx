import React, { useMemo } from 'react';
import { View } from 'react-native';
import { category } from '../data/categories';
import { offerNote, priceRange } from '../domain/priceGuide';
import { useStore } from '../store';
import { radius, space, useTheme } from '../theme';
import { naira } from '../utils/format';
import { Icon, Row, Txt } from './ui';

/** "Typical price for Plumber in Yaba, Lagos: ₦15,000 – ₦30,000 (most around ₦20,000)". */
export function PriceGuide({ categoryId, city, area, offer, compact, plain, from }: { categoryId: string; city: string; area?: string; offer?: number; compact?: boolean; plain?: boolean; from?: { name: string; amount?: number } }) {
  const { c } = useTheme();
  const artisans = useStore((s) => s.artisans);
  const jobs = useStore((s) => s.jobs);
  const cat = category(categoryId);
  const r = useMemo(() => priceRange(artisans, jobs, cat, { city, area }), [artisans, jobs, cat, city, area]);
  const note = offer ? offerNote(r, offer) : null;
  if (compact) {
    return (
      <Txt v="tiny" muted>
        Typical in {r.scope === 'rough' ? city : r.place}: {naira(r.low)} – {naira(r.high)}
      </Txt>
    );
  }
  if (plain) {
    return (
      <View style={{ backgroundColor: c.card, borderRadius: radius.lg, padding: space.md, borderWidth: 1, borderColor: c.border }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Txt v="tiny" muted style={{ fontWeight: '700', letterSpacing: 0.6 }}>
              USUAL PRICE{r.scope === 'rough' ? '' : ` · ${r.place.toUpperCase()}`}
            </Txt>
            <Txt v="h2" style={{ marginTop: 2 }}>
              {naira(r.low)} – {naira(r.high)}
            </Txt>
            <Txt v="small" muted>
              {cat.name}
              {from?.amount ? ` · ${from.name} from ${naira(from.amount)}` : ''}
            </Txt>
          </View>
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.successSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="shield-checkmark" size={18} color={c.success} />
          </View>
        </Row>
        <Txt v="tiny" muted style={{ marginTop: 8 }}>
          {r.scope === 'rough' ? 'A rough guide for now. ' : ''}If a price goes well above this, Sleek tells you.
        </Txt>
      </View>
    );
  }
  // Position of the typical price (and the offer) on the bar.
  const span = Math.max(1, r.high - r.low);
  const pos = (n: number) => `${Math.min(100, Math.max(0, ((n - r.low) / span) * 100))}%` as const;
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.md, padding: space.md, borderWidth: 1, borderColor: c.border }}>
      <Row gap={6}>
        <Icon name="pricetags-outline" size={16} color={c.primary} />
        <Txt v="small" style={{ fontWeight: '700', flex: 1 }}>
          Typical price for {cat.name} {r.scope === 'rough' ? '' : `in ${r.place}`}
        </Txt>
      </Row>
      <Txt v="h3" style={{ marginTop: 6 }}>
        {naira(r.low)} – {naira(r.high)}
      </Txt>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: c.primarySoft, marginTop: 8 }}>
        <View style={{ position: 'absolute', left: pos(r.typical), top: -3, width: 3, height: 14, marginLeft: -1, backgroundColor: c.primary, borderRadius: 2 }} />
        {offer ? <View style={{ position: 'absolute', left: pos(offer), top: -5, width: 12, height: 12, marginLeft: -6, borderRadius: 6, backgroundColor: note?.tone === 'warning' ? c.warning : c.success, borderWidth: 2, borderColor: c.card }} /> : null}
      </View>
      <Txt v="tiny" muted style={{ marginTop: 8 }}>
        Most jobs around {naira(r.typical)}.{' '}
        {r.scope === 'rough' ? 'Rough guide by job size: there aren’t enough prices here yet.' : `Based on ${r.sample} prices from verified artisans and completed Sleek jobs.`} The real price depends on the job: agree it in the price pool.
      </Txt>
      {offer ? (
        <Txt v="small" color={note?.tone === 'warning' ? c.warning : c.textMuted} style={{ marginTop: 6 }}>
          This offer: {naira(offer)}. {note ? note.text : 'Within the usual range.'}
        </Txt>
      ) : null}
    </View>
  );
}
