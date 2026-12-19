import { Redirect, router } from 'expo-router';
import { feeSplit } from '../../domain/fees';
import React, { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { ContactCard } from '../../components/ContactCard';
import { showMessage } from '../../components/domain';
import { RiderMap } from '../../components/RiderMap';
import { Avatar, Banner, Button, Card, EmptyState, Icon, IconButton, KeyValue, Row, Screen, Section, Stat, Toggle, Txt } from '../../components/ui';
import { balanceOf, useMyCourier, useStore, useUnreadCount } from '../../store';
import { space, useTheme } from '../../theme';
import { naira, time } from '../../utils/format';

/** Delivery partner home: go online, take deliveries, pick up, deliver, see earnings. */
export default function RiderHome() {
  const { c } = useTheme();
  const me = useMyCourier();
  const unread = useUnreadCount();
  const orders = useStore((s) => s.orders);
  const products = useStore((s) => s.products);
  const sellers = useStore((s) => s.sellers);
  const customers = useStore((s) => s.customers);
  const ledger = useStore((s) => s.ledger);
  const rate = useStore((s) => s.platformConfig?.commissionRate ?? 0.2);
  const a = useStore(useShallow((s) => ({ online: s.setCourierOnline, accept: s.acceptDelivery, picked: s.markPickedUp, delivered: s.markDelivered, tick: s.tick })));
  useEffect(() => {
    const t = setInterval(() => a.tick(), 5000);
    return () => clearInterval(t);
  }, [a.tick]);
  const available = useMemo(() => orders.filter((o) => o.status === 'confirmed' && !o.rider), [orders]);
  if (!me) return null;
  if (!me.activatedAt) return <Redirect href="/verify" />;
  const current = orders.find((o) => o.rider?.id === me.id && (o.status === 'confirmed' || o.status === 'dispatched'));
  const done = orders.filter((o) => o.rider?.id === me.id && o.status === 'delivered');
  const earned = balanceOf(ledger, me.id);
  const sellerOf = (itemId: string) => sellers.find((x) => x.id === products.find((p) => p.id === itemId)?.sellerId);
  const run = (r: { ok: boolean; error?: string }) => !r.ok && showMessage('Not possible', r.error);

  return (
    <Screen
      title={`Hi ${me.name.split(' ')[0]}`}
      subtitle={me.online ? 'You’re online and can receive deliveries' : 'You’re offline'}
      back={false}
      right={
        <Row gap={4}>
          <IconButton icon="notifications-outline" label="Notifications" badge={unread} onPress={() => router.push('/notifications')} />
          <IconButton icon="person-circle-outline" label="Profile" onPress={() => router.push('/rider/profile')} />
        </Row>
      }
    >
      <Card style={{ borderColor: me.online ? c.success : c.border, borderWidth: 1.5 }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Txt v="bodyStrong">{me.online ? 'You’re online' : 'You’re offline'}</Txt>
            <Txt v="small" muted>
              {me.online ? 'New deliveries near you appear below.' : 'Go online to receive delivery requests.'}
            </Txt>
          </View>
          <Toggle label="Online" value={me.online} onChange={(v) => run(a.online(v))} />
        </Row>
      </Card>
      <Row gap={space.sm} style={{ marginTop: space.md }}>
        <View style={{ flex: 1 }}>
          <Stat label="Earned" value={naira(earned)} icon="wallet-outline" />
        </View>
        <View style={{ flex: 1 }}>
          <Stat label="Deliveries" value={String(me.deliveries)} icon="bicycle-outline" />
        </View>
        <View style={{ flex: 1 }}>
          <Stat label="Rating" value={`★ ${me.rating.toFixed(1)}`} icon="star-outline" />
        </View>
      </Row>

      {current ? (
        <Section title="Current delivery">
          <RiderMap progress={current.status === 'dispatched' ? 0.55 : 0.05} shopLabel={sellerOf(current.lines[0].itemId)?.businessName ?? 'Seller'} dropLabel={current.deliveryAddress.split(',').slice(-1)[0]?.trim() || 'Customer'} />
          <Card style={{ marginTop: space.sm }}>
            <KeyValue k="Order" v={`#${current.id.slice(-6).toUpperCase()}`} />
            <KeyValue k="Pick up from" v={`${sellerOf(current.lines[0].itemId)?.businessName ?? 'Seller'}, ${sellerOf(current.lines[0].itemId)?.area ?? ''}`} />
            <KeyValue k="Deliver to" v={current.deliveryAddress} />
            <KeyValue k="Items" v={current.lines.map((l) => `${l.qty} × ${products.find((p) => p.id === l.itemId)?.name ?? 'item'}`).join(', ')} />
            <KeyValue k="You earn" v={naira(feeSplit(current.deliveryFee, rate, 'delivery_fee').toArtisan)} strong />
            {current.status === 'confirmed' ? <Button title="Picked up from seller" icon="cube-outline" style={{ marginTop: space.sm }} onPress={() => run(a.picked(current.id))} /> : <Button title="Delivered" icon="checkmark-done-outline" style={{ marginTop: space.sm }} onPress={() => run(a.delivered(current.id))} />}
          </Card>
          {(() => {
            const cust = customers.find((x) => x.id === current.userId);
            return cust ? <ContactCard unlocked who="Customer" name={cust.name} phone={cust.phone} /> : null;
          })()}
        </Section>
      ) : null}

      <Section title={`Available deliveries (${available.length})`}>
        {!me.online ? (
          <Banner tone="info" icon="moon-outline" body="Go online to see and accept deliveries near you." />
        ) : available.length ? (
          available.map((o) => {
            const sel = sellerOf(o.lines[0].itemId);
            return (
              <Card key={o.id} style={{ marginBottom: space.sm }}>
                <Row gap={space.md}>
                  <Avatar name={sel?.businessName ?? 'Seller'} color={sel?.avatarColor} size={40} />
                  <View style={{ flex: 1 }}>
                    <Txt v="bodyStrong">{sel?.businessName ?? 'Seller'} → {o.deliveryAddress.split(',').slice(-1)[0]?.trim()}</Txt>
                    <Txt v="small" muted>
                      {o.lines.length} item{o.lines.length === 1 ? '' : 's'} · packed {time(o.confirmedAt ?? o.placedAt)}
                    </Txt>
                  </View>
                  <Txt v="bodyStrong" color={c.success}>
                    {naira(feeSplit(o.deliveryFee, rate, 'delivery_fee').toArtisan)}
                  </Txt>
                </Row>
                <Button small title="Accept delivery" icon="checkmark" style={{ marginTop: space.sm }} disabled={!!current} onPress={() => run(a.accept(o.id))} />
              </Card>
            );
          })
        ) : (
          <EmptyState icon="bicycle-outline" title="No deliveries right now" body="When a seller packs an order, it appears here. Stay online." />
        )}
      </Section>

      {done.length ? (
        <Section title="Completed">
          {done.slice(0, 5).map((o) => (
            <Row key={o.id} gap={8} style={{ marginBottom: 6 }}>
              <Icon name="checkmark-circle" size={16} color={c.success} />
              <Txt v="small" style={{ flex: 1 }}>
                #{o.id.slice(-6).toUpperCase()} · {o.deliveryAddress.split(',').slice(-1)[0]?.trim()}
              </Txt>
              <Txt v="small">{naira(feeSplit(o.deliveryFee, rate, 'delivery_fee').toArtisan)}</Txt>
            </Row>
          ))}
        </Section>
      ) : null}
      <Txt v="tiny" muted style={{ marginTop: space.lg }}>
        Sleek’s commission is {Math.round(rate * 100)}% of each delivery fee. Earnings are paid to {me.payoutAccount ? `${me.payoutAccount.bankName} ••${me.payoutAccount.accountNumberLast4}` : 'your bank'}.
      </Txt>
    </Screen>
  );
}
