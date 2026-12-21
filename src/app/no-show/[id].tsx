import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { ArrivalFacts } from '../../components/arrival';
import { showMessage } from '../../components/domain';
import { Banner, Button, Card, Divider, Field, Icon, KeyValue, Row, Screen, Section, Txt } from '../../components/ui';
import { canAppealNoShow, NO_SHOW_APPEAL_DAYS, NO_SHOW_WAIT_MIN } from '../../domain/arrival';
import type { CapturedMedia } from '../../domain/types';
import { useJob, useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { requestCapture } from '../../utils/captureBus';
import { day, naira, time } from '../../utils/format';

/** A job closed as a customer no-show: the proof Sleek has, where the money went, and the appeal. */
export default function NoShow() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const userId = useStore((s) => s.session.userId);
  const artisan = useStore((s) => s.artisans.find((a) => a.id === job?.artisanId));
  const appeal = useStore((s) => s.appealNoShow);
  const logCapture = useStore((s) => s.logCapture);
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<CapturedMedia[]>([]);

  if (!job?.noShow || !artisan) return <Screen title="No-show">{<Txt>Not found.</Txt>}</Screen>;
  const n = job.noShow;
  const a = job.arrival;
  const isCustomer = userId === job.customerId;
  const who = (job.workerId ? artisan.workers.find((w) => w.id === job.workerId)?.name : undefined) ?? artisan.businessName ?? artisan.name;
  const first = who.split(' ')[0];
  const ap = n.appeal;
  const send = () => {
    const r = appeal(job.id, text, photos);
    if (!r.ok) return showMessage('Not sent', r.error);
    showMessage('Appeal sent', 'Sleek checks everything and tells you the decision in the app.');
  };
  const events: [string, string][] = [
    a?.arrivedAt ? [isCustomer ? `${first} checked in at your address` : 'You checked in at the address', `${day(a.arrivedAt)} ${time(a.arrivedAt)}${a.location?.distanceKm != null ? ` · ${Math.round(a.location.distanceKm * 1000)} m away` : ''}`] : null,
    a?.selfie ? [isCustomer ? 'Selfie matched their verified ID' : 'Your selfie matched your verified ID', `${Math.round(a.selfie.score * 100)}% · ${time(a.selfie.at)}`] : null,
    ['Reported nobody at the door', time(n.waitedFrom)],
    [`Waited ${NO_SHOW_WAIT_MIN} minutes, then closed`, time(n.at)],
  ].filter(Boolean) as [string, string][];

  return (
    <Screen title="No-show" subtitle={job.title}>
      <Card style={{ gap: space.md }}>
        <ArrivalFacts job={job} />
        <Divider />
        {events.map(([t, d]) => (
          <Row key={t} gap={space.md}>
            <Icon name="ellipse" size={8} color={c.primary} />
            <View style={{ flex: 1 }}>
              <Txt v="small" style={{ fontWeight: '600' }}>
                {t}
              </Txt>
              <Txt v="tiny" muted>
                {d}
              </Txt>
            </View>
          </Row>
        ))}
      </Card>

      <Section title="The money">
        <Card>
          {n.feeToArtisan ? <KeyValue k={`Fee to ${first}`} v={naira(n.feeToArtisan)} /> : null}
          <KeyValue k="Trip (10% of the job price)" v={naira(n.tripToArtisan)} />
          <KeyValue k={isCustomer ? 'Refunded to you' : 'Refunded to the customer'} v={naira(n.refunded)} strong />
          {n.payout ? (
            <Txt v="small" muted style={{ marginTop: space.sm }}>
              {n.payout.status === 'held'
                ? `${isCustomer ? `${first}’s ` : 'Your '}${n.payout.feeIds.length ? 'fee and trip payment stay' : 'trip payment stays'} in Sleek Protect Pay until ${day(n.payout.releaseAt)}${isCustomer ? ', while you can appeal.' : `, while the customer can appeal. Then ${naira(n.payout.amount)} comes to your earnings.`}`
                : n.payout.status === 'returned'
                  ? 'The fee and trip went back to the customer after the appeal.'
                  : `Paid to ${isCustomer ? first : 'you'} on ${day(n.payout.paidAt ?? n.payout.releaseAt)}.`}
            </Txt>
          ) : null}
        </Card>
      </Section>

      {ap ? (
        <Section title="Appeal">
          <Banner
            tone={ap.status === 'open' ? 'info' : ap.status === 'reversed' ? 'success' : 'warning'}
            title={ap.status === 'open' ? 'Sleek is checking' : ap.status === 'reversed' ? `Upheld · ${naira(ap.returned ?? 0)} returned` : 'Not upheld'}
            body={ap.status === 'open' ? `Sent ${day(ap.at)}. Sleek checks the check-in, selfie, location, the chat and the job’s timeline.` : ap.note ?? ''}
          />
          <Txt v="small" muted style={{ marginTop: space.sm }}>
            “{ap.text}”
          </Txt>
        </Section>
      ) : isCustomer && canAppealNoShow(job, Date.now()) ? (
        <Section title="Think this is wrong?">
          <Txt v="small" muted style={{ marginBottom: space.sm }}>
            Appeal by {day(new Date(new Date(n.at).getTime() + NO_SHOW_APPEAL_DAYS * 86_400_000).toISOString())}. Sleek checks the proof above, the chat and the job’s timeline, then decides.
          </Txt>
          <Field label="What happened?" placeholder="e.g. I was home and nobody knocked. My gateman was at the gate all afternoon." value={text} onChangeText={setText} multiline maxLength={600} />
          <Row wrap gap={space.sm} style={{ marginBottom: space.md }}>
            {photos.map((p) => (
              <Image key={p.id} source={{ uri: p.uri }} style={{ width: 64, height: 64, borderRadius: radius.md }} />
            ))}
            {photos.length < 4 ? (
              <Pressable onPress={() => requestCapture('dispute_evidence', (uri) => setPhotos((x) => [...x, logCapture('dispute_evidence', uri, job.id)]), job.id)} accessibilityRole="button" accessibilityLabel="Add a photo" style={{ width: 64, height: 64, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="camera-outline" size={20} color={c.primary} />
              </Pressable>
            ) : null}
          </Row>
          <Button title="Send appeal" icon="send" disabled={text.trim().length < 15} onPress={send} />
        </Section>
      ) : null}

      <Button variant="ghost" title="Open chat" icon="chatbubbles-outline" style={{ marginTop: space.lg }} onPress={() => router.push({ pathname: '/chat/[id]', params: { id: job.id } })} />
    </Screen>
  );
}
