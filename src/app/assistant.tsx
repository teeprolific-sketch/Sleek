import { router, useLocalSearchParams } from 'expo-router';
import { Select } from '../components/Select';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { AddressConfirm } from '../components/AddressConfirm';
import { showMessage } from '../components/domain';
import { Banner, Button, Card, Field, Icon, KeyValue, Row, Screen, Section, Txt } from '../components/ui';
import { isLocationDisclosed } from '../domain/escrow';
import { matchText, type MaterialMatch } from '../domain/materialsMatch';
import type { CartLine, ServiceItem } from '../domain/types';
import { cartTotals, useMyCustomer, useStore } from '../store';
import { space, useTheme } from '../theme';
import { naira } from '../utils/format';

type Match = MaterialMatch;
const matchLine = (raw: string, items: ServiceItem[]): Match => matchText(raw, items);

/**
 * Sleek AI agent: paste any shopping list (or use the artisan's materials list)
 * and it finds the cheapest match for each item on Sleek Services, then orders
 * and pays in one go. Production uses Sleek AI for matching; the demo matches by keywords.
 */
export default function LiveAgent() {
  const { c } = useTheme();
  const { jobId } = useLocalSearchParams<{ jobId?: string }>();
  const me = useMyCustomer();
  const job = useStore((s) => s.jobs.find((j) => j.id === jobId));
  const products = useStore((s) => s.products);
  const sellers = useStore((s) => s.sellers);
  const placeOrder = useStore((s) => s.placeOrder);
  const [text, setText] = useState(job?.materials?.map((l) => `${l.qty} ${l.name}`).join('\n') ?? '');
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [deliverTo, setDeliverTo] = useState<'customer' | 'artisan'>(job && isLocationDisclosed(job) ? 'artisan' : 'customer');
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const live = useMemo(() => products.filter((p) => p.status !== 'unlisted' && p.kind === 'product' && !sellers.find((x) => x.id === p.sellerId)?.suspended), [products, sellers]);
  if (!me) return null;

  const find = () => {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return showMessage('Add your list', 'Paste or type one item per line.');
    setMatches(lines.map((l) => matchLine(l, live)));
  };
  const found = (matches ?? []).filter((m) => m.item);
  const cart: CartLine[] = found.map((m) => ({ itemId: m.item!.id, qty: m.qty }));
  const totals = cartTotals(cart, products, sellers);
  const canArtisan = !!job && isLocationDisclosed(job);

  const order = async () => {
    setConfirming(false);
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
    <Screen title="Sleek live agent" subtitle="I’ll find everything on Sleek Services" footer={matches ? <Button title={cart.length ? `Order & pay ${naira(totals.total)}` : 'Nothing matched yet'} icon="bag-check-outline" loading={loading} disabled={!cart.length} onPress={() => setConfirming(true)} /> : <Button title="Find these items" icon="sparkles" onPress={find} />}>
      <AddressConfirm
        visible={confirming}
        title="Deliver to this address?"
        address={
          deliverTo === 'artisan' && job
            ? { who: 'Your artisan, at the job', label: job.title, lines: [job.address.line1, `${job.address.area}, ${job.address.city}`] }
            : { who: 'You', label: me.addresses[0]?.label, lines: [me.addresses[0]?.line1 ?? '', `${me.addresses[0]?.area ?? me.area}${me.addresses[0]?.city ? `, ${me.addresses[0].city}` : ''}`] }
        }
        note={`${deliverTo === 'artisan' ? 'The rider takes it to your artisan, not to you.' : 'The rider brings it to you, not to your artisan.'} Check it carefully before you pay.`}
        confirmLabel={`Yes, deliver here · Pay ${naira(totals.total)}`}
        onConfirm={order}
        onChange={() => setConfirming(false)}
        onClose={() => setConfirming(false)}
      />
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
          <View style={{ marginTop: space.sm }}>
            <Select label="Deliver to" options={[{ value: 'customer', label: 'Me' }, { value: 'artisan', label: 'My artisan', hint: canArtisan ? undefined : 'Available once the job price is in Sleek Protect Pay' }]} value={deliverTo} onChange={(v) => (v === 'artisan' && !canArtisan ? showMessage('Not yet', 'Delivery to your artisan is available once the job price is protected in Sleek Protect Pay.') : setDeliverTo(v))} />
          </View>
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
