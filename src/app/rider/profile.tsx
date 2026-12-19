import { router } from 'expo-router';
import React from 'react';
import { ListItem, Section } from '../../components/ui';
import Account from '../../screens/Account';
import { useMyCourier } from '../../store';

export default function RiderProfile() {
  const me = useMyCourier();
  if (!me) return null;
  return (
    <Account>
      <Section title="Delivery">
        <ListItem icon="bicycle-outline" title="Delivery dashboard" subtitle={me.online ? 'Online' : 'Offline'} onPress={() => router.replace('/rider')} />
        <ListItem icon="car-outline" title="Vehicle" subtitle={me.vehicle ? `${me.vehicle.type} · ${me.vehicle.plate}` : 'Not added'} onPress={() => router.push('/verify')} />
        <ListItem icon="card-outline" title="Payout account" subtitle={me.payoutAccount ? `${me.payoutAccount.bankName} ••${me.payoutAccount.accountNumberLast4}` : 'Not set'} onPress={() => router.push('/payout-account')} />
      </Section>
    </Account>
  );
}
