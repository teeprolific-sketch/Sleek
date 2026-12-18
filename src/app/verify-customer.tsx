import { router } from 'expo-router';
import React, { useState } from 'react';
import { emptyIdForm, IdForm, idFormProblem } from '../components/IdForm';
import { Banner, Button, Screen, Spacer, Steps, Txt } from '../components/ui';
import { idSummary } from '../domain/idDocuments';
import { useMyCustomer, useStore } from '../store';

/** Optional for customers: offered after a few paid jobs. Any accepted ID with a matching name, plus a photo of the card, earns the verified badge. */
export default function VerifyCustomer() {
  const me = useMyCustomer();
  const verifyCustomer = useStore((s) => s.verifyCustomer);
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
    <Screen title="Get your verified badge" footer={done ? <Button title="Done" onPress={() => router.replace('/home')} /> : <Button title="Check my ID" loading={loading} onPress={submit} />}>
      <Steps current={done ? 2 : 1} steps={['Jobs done', 'ID check', 'Verified badge']} />
      <Spacer />
      {done ? (
        <Banner tone="success" icon="checkmark-circle" title="You’re verified" body={`${idSummary(me.identity?.idType, me.identity?.ninLast4)}. Artisans now see your verified badge.`} />
      ) : (
        <>
          <Txt muted>Optional. A verified badge shows artisans you’re a trusted customer. Use NIN, passport, driver’s licence or voter’s card.</Txt>
          <Spacer />
          <IdForm value={form} onChange={setForm} error={error} />
          <Spacer />
          <Banner tone="primary" icon="lock-closed" body="We check it with the issuing authority through our licensed partner and keep only the last 4 characters. One ID can only be used for one customer account." />
          <Button variant="ghost" title="Not now" onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />
        </>
      )}
    </Screen>
  );
}
