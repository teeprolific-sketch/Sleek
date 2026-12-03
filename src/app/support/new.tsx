import { router, useLocalSearchParams } from 'expo-router';
import type { Lang } from '../../i18n';
import { SUPPORT_LANGS } from '../../i18n/support';
import { Select } from '../../components/Select';
import React, { useState } from 'react';
import { showMessage } from '../../components/domain';
import { Banner, Button, Field, Screen } from '../../components/ui';
import { moderateMessage } from '../../domain/moderation';
import type { TicketCategory } from '../../domain/types';
import { useStore } from '../../store';

const CATS: { value: TicketCategory; label: string }[] = [
  { value: 'payment', label: 'Payment or refund' },
  { value: 'job', label: 'A job' },
  { value: 'order', label: 'An order' },
  { value: 'verification', label: 'Verification' },
  { value: 'account', label: 'My account' },
  { value: 'safety', label: 'Safety' },
  { value: 'other', label: 'Something else' },
];

export default function NewTicket() {
  const p = useLocalSearchParams<{ jobId?: string; orderId?: string; category?: TicketCategory }>();
  const openTicket = useStore((s) => s.openTicket);
  const job = useStore((s) => s.jobs.find((j) => j.id === p.jobId));
  const [cat, setCat] = useState<TicketCategory>(p.category ?? (p.jobId ? 'job' : p.orderId ? 'order' : 'payment'));
  const [subject, setSubject] = useState(job ? `Help with “${job.title}”` : p.orderId ? `Order #${p.orderId.slice(-6).toUpperCase()}` : '');
  const [text, setText] = useState('');
  const [lang, setLang] = useState<Lang>((useStore.getState().settings.language ?? 'en') as Lang);
  const [error, setError] = useState<string | null>(null);

  const send = () => {
    const m = moderateMessage(`${subject} ${text}`);
    if (!m.allowed) return setError('No need to share phone numbers or emails. Support replies right here in the app.');
    const r = openTicket({ subject, category: cat, text, jobId: p.jobId, orderId: p.orderId, language: lang });
    if (!r.ok) return setError(r.error);
    router.replace({ pathname: '/support/[id]', params: { id: r.value } });
    if (cat === 'safety') showMessage('Safety team alerted', 'If you are in danger right now, call 112.');
  };

  return (
    <Screen title="Contact support" footer={<Button title="Send" icon="send" onPress={send} />}>
      <Select label="What is it about?" options={CATS} value={cat} onChange={setCat} />
      <Select label="Reply to me in" options={SUPPORT_LANGS.map((l) => ({ value: l.code, label: l.label }))} value={lang} onChange={setLang} hint="You can write in any of these languages. A Sleek agent who speaks it will reply." />
      <Field label="Subject" value={subject} onChangeText={setSubject} placeholder="e.g. I was charged twice" />
      <Field label="Tell us what happened" multiline value={text} onChangeText={setText} placeholder="The more detail, the faster we can help." error={error} />
      {p.jobId || p.orderId ? <Banner tone="info" icon="link-outline" body={`We’ll attach ${p.jobId ? 'the job, its chat and payment' : 'the order and its delivery'} details so you don’t have to explain twice.`} /> : null}
    </Screen>
  );
}
