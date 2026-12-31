import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { emptyIdForm, IdForm, idFormProblem } from '../../components/IdForm';
import { Banner, Button, Screen, Spacer, Txt } from '../../components/ui';
import { useStore, useVerifiable } from '../../store';

/** Step 1 of identity: any accepted ID (NIN, passport, driver's licence, voter's card...) plus a photo of the physical document. */
export default function IdStep() {
  const { workerId } = useLocalSearchParams<{ workerId?: string }>();
  const who = useVerifiable(workerId);
  const verifyId = useStore((s) => s.verifyId);
  const worker = who?.kind === 'worker' ? who : undefined;
  const [form, setForm] = useState(() => emptyIdForm(who?.name ?? ''));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const p = idFormProblem(form);
    if (p) return setError(p);
    setError(null);
    setLoading(true);
    const r = await verifyId({ ...form, capturedInApp: true }, workerId);
    setLoading(false);
    if (!r.ok) return setError(r.error);
    // Everyone did the face check first: the ID was just matched to it.
    const st = useStore.getState();
    if (who?.kind === 'customer') {
      const ci = st.customers.find((x) => x.id === st.session.userId)?.identity;
      return router.replace(ci?.faceMatch === 'passed' ? '/seller' : '/verify-customer');
    }
    const a = st.artisans.find((x) => x.id === st.session.userId);
    const ident = workerId ? a?.workers.find((w) => w.id === workerId)?.identity : a?.identity;
    router.replace({ pathname: ident?.faceMatch === 'passed' ? '/verify' : '/verify/liveness', params: workerId ? { workerId } : {} });
  };

  return (
    <Screen title="Verify your ID" subtitle={worker ? `For ${worker.name}` : undefined} footer={<Button title="Check ID" loading={loading} onPress={submit} />}>
      <Txt v="h2">Your identity document</Txt>
      <Txt muted style={{ marginTop: 6 }}>
        Use any ID accepted in your country. In Nigeria: NIN, international passport, driver’s licence or voter’s card. We check it with the issuing authority. The name must match {worker ? 'the worker’s name' : 'your account name'}, and one ID can only be used for one Sleek account.
      </Txt>
      <Spacer h={20} />
      <IdForm value={form} onChange={setForm} error={error} />
      <Spacer />
      <Banner tone="primary" icon="lock-closed" body="We never keep your full ID number on this phone: only the last 4 characters and the result. Next: a quick liveness check so we can match your face to the ID." />
    </Screen>
  );
}
