import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { showMessage } from '../components/domain';
import { Banner, Button, Card, Chip, Field, Icon, KeyValue, Row, Screen, Section, Txt } from '../components/ui';
import { isLocationDisclosed } from '../domain/escrow';
import type { CartLine, ServiceItem } from '../domain/types';
import { cartTotals, useMyCustomer, useStore } from '../store';
import { space, useTheme } from '../theme';
import { naira } from '../utils/format';

interface Match {
  line: string;
  qty: number;
  item?: ServiceItem;
}

const STOP = new Set(['and', 'the', 'for', 'with', 'of', 'a', 'an', 'x', 'pcs', 'pc', 'piece', 'pieces', 'set', 'new']);
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));

/** Finds the closest Sleek Services item for a line like "2 brake pads (Corolla)". */
function matchLine(raw: string, items: ServiceItem[]): Match {
  const m = raw.trim().match(/^(\d+)\s*[x×]?\s+(.*)$/i);
  const qty = m ? Math.max(1, Number(m[1])) : 1;
  const text = m ? m[2] : raw.trim();
  const q = words(text);
  let best: ServiceItem | undefined;
  let bestScore = 0;
  for (const it of items) {
    const hay = new Set(words(`${it.name} ${it.group} ${it.description}`));
    const name = new Set(words(it.name));
    let score = 0;
    for (const w of q) {
      const stem = w.replace(/s$/, '');
      if ([...name].some((h) => h.replace(/s$/, '') === stem)) score += 3;
      else if ([...hay].some((h) => h.replace(/s$/, '') === stem)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = it;
    }
  }
  return { line: text, qty, item: bestScore >= 2 ? best : undefined };
}

/**
 * Sleek live agent: paste any shopping list (or use the artisan's materials list)
 * and it finds each item on Sleek Services, then orders and pays in one go.
 * Production uses Sleek AI for matching; the demo matches by keywords.
 */
export default function LiveAgent() {
  const { c } = useTheme();
  const { jobId } = useLocalSearchParams<{ jobId?: string }>();
  const me = useMyCustomer();
  const job = useStore((s) => s.jobs.find((j) => j.id === jobId));
  const products = useStore((s) => s.products);
  const sellers = useStore((s) => s.sellers);
  const placeOrder = useStore((s) => s.placeOrder);
  const fee = useStore((s) => s.platformConfig?.deliveryFee);
  const [text, setText] = useState(job?.materials?.map((l) => `${l.qty} ${l.name}`).join('\n') ?? '');
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [deliverTo, setDeliverTo] = useState<'customer' | 'artisan'>(job && isLocationDisclosed(job) ? 'artisan' : 'customer');
  const [loading, setLoading] = useState(false);
  const live = useMemo(() => products.filter((p) => p.status !== 'unlisted' && p.kind === 'product' && !sellers.find((x) => x.id === p.sellerId)?.suspended), [products, sellers]);
  if (!me) return null;

  const find = () => {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return showMessage('Add your list', 'Paste or type one item per line.');
    setMatches(lines.map((l) => matchLine(l, live)));
  };
  const found = (matches ?? []).filter((m) => m.item);
  const cart: CartLine[] = found.map((m) => ({ itemId: m.item!.id, qty: m.qty }));
  const totals = cartTotals(cart, products, fee);
  const canArtisan = !!job && isLocationDisclosed(job);

  const order = async () => {
    if (!cart.length) return;
    useStore.setState({ cart });
    setLoading(true);
    const address = deliverTo === 'artisan' && job ? `${job.address.line1}, ${job.address.area}` : `${me.addresses[0]?.line1 ?? ''}, ${me.addresses[0]?.area ?? me.area}`;
    const r = await placeOrder({ deliverTo, jobId: deliverTo === 'artisan' ? job?.id : undefined, address, method: 'card' });
    setLoading(false);
    if (!r.ok) return showMessage('Order not placed', r.error);
    router.replace({ pathname: '/orders/[id]', params: { id: r.value } });
  };

  return (
    <Screen title="Sleek live agent" subtitle="I’ll find everything on Sleek Services" footer={matches ? <Button title={cart.length ? `Order & pay ${naira(totals.total)}` : 'Nothing matched yet'} icon="bag-check-outline" loading={loading} disabled={!cart.length} onPress={order} /> : <Button title="Find these items" icon="sparkles" onPress={find} />}>
      <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="sparkles" size={18} color={c.primaryText} />
        </View>
        <Card style={{ flex: 1 }}>
          <Txt>{job?.materials ? `Here’s what your artisan needs for “${job.title}”. I can order it all and have a Sleek rider bring it.` : 'Paste the list of things you need, one per line. I’ll match each item and order them for you.'}</Txt>
        </Card>
      </Row>
      <Field multiline value={text} onChangeText={(t) => { setText(t); setMatches(null); }} placeholder={'e.g.\n2 brake pads\n1 PVC pipe kit\n20 litres paint'} style={{ marginTop: space.md }} />
      {matches ? (
        <Section title={`Found ${found.length} of ${matches.length}`}>
          {matches.map((m, i) => (
            <Card key={i} style={{ marginBottom: space.sm }}>
              <Row gap={space.sm}>
                <Icon name={m.item ? 'checkmark-circle' : 'help-circle-outline'} color={m.item ? c.success : c.warning} />
                <View style={{ flex: 1 }}>
                  <Txt v="small" muted>
                    You asked: {m.qty} × {m.line}
                  </Txt>
                  {m.item ? (
                    <>
                      <Txt v="bodyStrong">{m.item.name}</Txt>
                      <Txt v="small" muted>
                        {naira(m.item.price)} / {m.item.unit} · {m.item.vendor}
                      </Txt>
                    </>
                  ) : (
                    <Txt v="small">Not on Sleek Services yet. Your artisan can source it.</Txt>
                  )}
                </View>
                {m.item ? <Txt v="bodyStrong">{naira(m.item.price * m.qty)}</Txt> : null}
              </Row>
            </Card>
          ))}
          <Txt v="small" style={{ fontWeight: '600', marginTop: space.sm, marginBottom: 6 }}>
            Deliver to
          </Txt>
          <Row wrap gap={8}>
            <Chip label="Me" selected={deliverTo === 'customer'} onPress={() => setDeliverTo('customer')} />
            <Chip label="My artisan" selected={deliverTo === 'artisan'} onPress={() => (canArtisan ? setDeliverTo('artisan') : showMessage('Not yet', 'Delivery to your artisan is available once the job price is protected in Sleek Protect Pay.'))} />
          </Row>
          <Card tone="soft" style={{ marginTop: space.md }}>
            <KeyValue k="Items" v={naira(totals.subtotal)} />
            <KeyValue k="Delivery by a Sleek rider" v={naira(totals.deliveryFee)} />
            <KeyValue k="Total" v={naira(totals.total)} strong />
          </Card>
          <Banner tone="primary" icon="shield-checkmark-outline" body="Your payment is protected. Verified sellers pack it and a verified Sleek rider delivers it." />
        </Section>
      ) : null}
    </Screen>
  );
}
