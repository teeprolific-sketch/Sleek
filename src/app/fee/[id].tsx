import { router, useLocalSearchParams } from 'expo-router';
import { artisanPhotoKey } from '../../components/providers';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { showMessage } from '../../components/domain';
import { Avatar, Banner, Button, Card, Icon, KeyValue, Row, Screen, Txt } from '../../components/ui';
import { category } from '../../data/categories';
import { bookingFeeOf, ENGAGE_HOURS, FEE_HELP, FEE_LABEL } from '../../domain/fees';
import type { PaymentMethod } from '../../services/payments';
import { useJob, useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { naira } from '../../utils/format';

const METHODS: { id: PaymentMethod; icon: string; title: string; body: string }[] = [
  { id: 'card', icon: 'card-outline', title: 'Debit card', body: 'Verve, Mastercard or Visa' },
  { id: 'transfer', icon: 'swap-horizontal-outline', title: 'Bank transfer', body: 'Pay into a one-time Sleek Protect Pay account' },
  { id: 'ussd', icon: 'keypad-outline', title: 'USSD', body: 'Works without data' },
];

/** Pay a booking, inspection or consultancy fee into Sleek Protect Pay. */
export default function PayFee() {
  const { c } = useTheme();
  const { id, feeId } = useLocalSearchParams<{ id: string; feeId?: string }>();
  const job = useJob(id);
  const artisan = useStore((s) => s.artisans.find((a) => a.id === job?.artisanId));
  const payFee = useStore((s) => s.payFee);
  const [method, setMethod] = useState<PaymentMethod>('card');
  const [loading, setLoading] = useState(false);
  const fee = job?.fees?.find((f) => f.id === feeId) ?? (job ? bookingFeeOf(job) : undefined);
  if (!job || !artisan || !fee) return <Screen title="Pay a fee">{<Txt>Nothing to pay.</Txt>}</Screen>;
  const label = FEE_LABEL[fee.type];
  const paid = fee.status !== 'unpaid';
  const open = () => router.replace({ pathname: '/chat/[id]', params: { id: job.id } });

  const pay = async () => {
    setLoading(true);
    const r = await payFee(job.id, fee.id, method);
    setLoading(false);
    if (!r.ok) return showMessage('Payment didn’t go through', r.error);
    open();
  };

  return (
    <Screen title={label} subtitle={`${category(job.categoryId).name} · ${artisan.businessName ?? artisan.name}`} footer={paid ? <Button title="Back to chat" icon="chatbubbles-outline" onPress={open} /> : <Button title={`Pay ${naira(fee.amount)}`} icon="shield-checkmark" loading={loading} onPress={pay} />}>
      <Card>
        <Row gap={space.md}>
          <Avatar name={artisan.businessName ?? artisan.name} color={artisan.avatarColor} photo={artisanPhotoKey(artisan)} />
          <View style={{ flex: 1 }}>
            <Txt v="bodyStrong">{job.title}</Txt>
            <Txt v="small" muted>
              {FEE_HELP[fee.type]}
            </Txt>
          </View>
        </Row>
        <View style={{ marginTop: space.md }}>
          <KeyValue k={label} v={naira(fee.amount)} strong />
          {fee.credit ? <KeyValue k="If you go ahead" v="Comes off the job price" /> : null}
          {fee.upfront || fee.type === 'booking' ? (
            <>
              <KeyValue k={`No reply in ${ENGAGE_HOURS} hours`} v="All back to you" />
              <KeyValue k="Cancel before they reply" v="All back to you" />
              <KeyValue k="Cancel after they reply" v="Half back to you" />
            </>
          ) : null}
        </View>
      </Card>
      {paid ? (
        <Banner tone="success" icon="shield-checkmark" title="Paid and protected" body={`${naira(fee.amount)} is in Sleek Protect Pay.`} />
      ) : (
        <View style={{ marginTop: space.lg, gap: space.sm }}>
          {METHODS.map((m) => {
            const on = method === m.id;
            return (
              <Pressable key={m.id} onPress={() => setMethod(m.id)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={{ borderWidth: 1.5, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.card, borderRadius: radius.md, padding: space.md }}>
                <Row gap={space.md}>
                  <Icon name={m.icon} color={c.primary} />
                  <View style={{ flex: 1 }}>
                    <Txt v="bodyStrong">{m.title}</Txt>
                    <Txt v="small" muted>
                      {m.body}
                    </Txt>
                  </View>
                  <Icon name={on ? 'radio-button-on' : 'ellipse-outline'} size={18} color={on ? c.primary : c.textMuted} />
                </Row>
              </Pressable>
            );
          })}
        </View>
      )}
      <View style={{ marginTop: space.lg }}>
        <Banner
          tone="primary"
          icon="shield-checkmark-outline"
          body={
            (fee.type === 'booking'
              ? 'Your payment is protected. The chat opens as soon as you pay. If the artisan never replies, you get it back.'
              : `Your payment is protected. It goes to the artisan only after the ${fee.type === 'inspection' ? 'inspection' : 'consultation'} is done; if it doesn’t happen, you get it back.${fee.upfront ? ' The chat opens as soon as you pay.' : ''}`) + (fee.credit ? ' If you go ahead with the job, this amount comes off the price.' : '')
          }
        />
      </View>
    </Screen>
  );
}
