import { router } from 'expo-router';
import React, { useState } from 'react';
import { emptyIdForm, IdForm, idFormProblem } from '../components/IdForm';
import { Banner, Button, Screen, Spacer, Steps, Txt } from '../components/ui';
import { idSummary } from '../domain/idDocuments';
import { useMyCustomer, useStore } from '../store';

/** Customers do a simple check: any accepted ID with a matching name, plus a photo of the card. Then they can book. */
export default function VerifyCustomer() {
  const me = useMyCustomer();
  const verifyCustomer = useStore((s) => s.verifyCustomer);
  const signOut = useStore((s) => s.signOut);
  const [form, setForm] = useState(() => emptyIdForm(me?.name ?? ''));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!me) return null;
  const done = me.identity?.nin === 'passed';
  const submit = async () => {
    const p = idFormProblem(form);
    if (p) return setError(p);
    setLoading(true);
    const r = await verifyCustomer({ ...form, capturedInApp: true });
    setLoading(false);
    if (!r.ok) return setError(r.error);
    router.replace('/home');
  };
  return (
    <Screen title="Verify your account" back={false} footer={done ? <Button title="Start booking" onPress={() => router.replace('/home')} /> : <Button title="Check my ID" loading={loading} onPress={submit} />}>
      <Steps current={done ? 2 : 1} steps={['Phone confirmed', 'ID check', 'Ready to book']} />
      <Spacer />
      {done ? (
        <Banner tone="success" icon="checkmark-circle" title="You’re verified" body={`${idSummary(me.identity?.idType, me.identity?.ninLast4)}. You can now book verified artisans.`} />
      ) : (
        <>
          <Txt muted>Every Sleek account is verified, so artisans know who they are working for. Use any accepted ID: NIN, international passport, driver’s licence or voter’s card. It takes about a minute.</Txt>
          <Spacer />
          <IdForm value={form} onChange={setForm} error={error} />
          <Spacer />
          <Banner tone="primary" icon="lock-closed" body="We check it with the issuing authority through our licensed partner and keep only the last 4 characters. One ID can only be used for one customer account." />
          <Button variant="ghost" title="Sign out" onPress={() => { signOut(); router.replace('/auth/sign-in'); }} />
        </>
      )}
    </Screen>
  );
}
