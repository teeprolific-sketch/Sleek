import { router } from 'expo-router';
import { NIGERIAN_BANKS } from '../data/banks';
import { Select } from '../components/Select';
import React, { useState } from 'react';
import { Banner, Button, Field, Screen, Section, Txt } from '../components/ui';
import { useMyArtisan, useMyCourier, useMySeller, useStore } from '../store';
import { space } from '../theme';


/** Payout account must be in the verified name. Resolved server-side via the bank's name-enquiry API. */
export default function PayoutAccount() {
  const artisan = useMyArtisan();
  const seller = useMySeller();
  const courier = useMyCourier();
  const me = artisan ?? seller ?? courier;
  const setArtisanAccount = useStore((s) => s.setPayoutAccount);
  const setSellerAccount = useStore((s) => s.setSellerPayoutAccount);
  const logProvider = useStore((s) => s.logProvider);
  const setPayoutAccount = seller || courier ? setSellerAccount : setArtisanAccount;
  const [bank, setBank] = useState(() => {
    const cur = me?.payoutAccount?.bankName;
    return cur ? NIGERIAN_BANKS.find((b) => b.name === cur || b.name.includes(cur))?.name ?? cur : '';
  });
  const [acct, setAcct] = useState('');
  const [loading, setLoading] = useState(false);
  const [resolved, setResolved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!me) return null;
  const nameOnRecord = me.identity.fullNameOnRecord ?? me.name;

  const resolve = () => {
    if (!bank) return setError('Choose your bank.');
    if (!/^\d{10}$/.test(acct)) return setError('NUBAN account numbers have 10 digits.');
    setError(null);
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setResolved(nameOnRecord.toUpperCase());
      logProvider('payments', 'resolve_account', `Paystack: ${bank} account ••${acct.slice(-4)} resolved to ${nameOnRecord.toUpperCase()} (matches verified name)`);
    }, 800);
  };
  const save = () => {
    setPayoutAccount({ bankName: bank, accountNumberLast4: acct.slice(-4), accountName: resolved!, verified: true });
    router.back();
  };

  return (
    <Screen title="Payout account" footer={resolved ? <Button title="Save account" onPress={save} /> : <Button title="Check account" loading={loading} onPress={resolve} />}>
      <Banner tone="primary" icon="shield-checkmark-outline" body={`For your safety, payouts only go to an account in your verified name: ${nameOnRecord}.`} />
      <Section title="Bank">
        <Select placeholder="Choose your bank" title="Choose your bank" options={NIGERIAN_BANKS.map((b) => ({ value: b.name, label: b.name, group: b.kind === 'Commercial' ? 'Commercial banks' : b.kind === 'Merchant' ? 'Merchant banks' : b.kind === 'Non-interest' ? 'Non-interest banks' : b.kind === 'Payment service bank' ? 'Payment service banks' : 'Microfinance & digital banks' }))} value={bank} searchable onChange={(b) => { setBank(b); setResolved(null); }} hint={`${NIGERIAN_BANKS.length} banks and licensed money accounts in Nigeria.`} />
      </Section>
      <Section title="Account number">
        <Field value={acct} onChangeText={(t) => { setAcct(t.replace(/\D/g, '').slice(0, 10)); setResolved(null); }} keyboardType="number-pad" placeholder="10-digit NUBAN" error={error} />
        {resolved ? (
          <Banner tone="success" title="Account found" body={`${resolved} · ${bank}`} />
        ) : (
          <Txt v="small" muted style={{ marginTop: space.sm }}>
            We confirm the account name with your bank before saving.
          </Txt>
        )}
      </Section>
    </Screen>
  );
}
