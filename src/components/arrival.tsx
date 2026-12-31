import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, View } from 'react-native';
import { arrivalStage, codeTriesLeft, LATE_OPTIONS, maskPhone, NO_SHOW_APPEAL_DAYS, noShowReadyAt, runningLateProblem, validContact } from '../domain/arrival';
import type { Artisan, FamilyMember, Job, MeetBy } from '../domain/types';
import { useStore } from '../store';
import { radius, space, useSheet, useTheme } from '../theme';
import { day, naira, time } from '../utils/format';
import { showMessage } from './domain';
import { ProviderPhoto } from './providers';
import { Banner, Button, Card, Chip, Field, Icon, Row, Txt } from './ui';

export interface MeetChoice {
  meet: MeetBy;
  name: string;
  phone: string;
  familyMemberId?: string;
}

export const meetFrom = (job: Pick<Job, 'arrival'>): MeetChoice => ({ meet: job.arrival?.meet ?? 'me', name: job.arrival?.contact?.name ?? '', phone: job.arrival?.contact?.phone ?? '', familyMemberId: job.arrival?.contact?.familyMemberId });
export const meetProblem = (m: MeetChoice): string | null => (m.meet === 'someone' ? validContact(m) : null);
export const contactOf = (m: MeetChoice) => (m.meet === 'someone' ? { name: m.name, phone: m.phone, familyMemberId: m.familyMemberId } : undefined);

const OPTIONS: { id: MeetBy; icon: string; title: string; body: string }[] = [
  { id: 'me', icon: 'person-outline', title: 'Me', body: 'You get a door code. Give it once their face matches.' },
  { id: 'someone', icon: 'people-outline', title: 'Someone else', body: 'Sleek texts them the code and the artisan’s photo.' },
  { id: 'remote', icon: 'phone-portrait-outline', title: 'Nobody, I’ll approve from my phone', body: 'You see their selfie and location, then let them start.' },
];

/** "Who'll meet the artisan?" in the address popup before paying, and when changing it later. */
export function MeetChooser({ value, onChange, family }: { value: MeetChoice; onChange: (m: MeetChoice) => void; family?: FamilyMember[] }) {
  const { c } = useTheme();
  const withPhone = (family ?? []).filter((f) => f.phone);
  return (
    <View style={{ gap: space.sm }}>
      <Txt v="bodyStrong">Who’ll meet the artisan?</Txt>
      {OPTIONS.map((o) => {
        const on = value.meet === o.id;
        return (
          <Pressable key={o.id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => onChange({ ...value, meet: o.id })}>
            <Row gap={space.md} style={{ padding: space.md, borderRadius: radius.lg, borderWidth: on ? 1.5 : 1, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.card }}>
              <Icon name={o.icon} size={20} color={on ? c.primaryStrong : c.textMuted} />
              <View style={{ flex: 1 }}>
                <Txt v="bodyStrong">{o.title}</Txt>
                <Txt v="small" muted>
                  {o.body}
                </Txt>
              </View>
              <Icon name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={on ? c.primary : c.border} />
            </Row>
          </Pressable>
        );
      })}
      {value.meet === 'someone' ? (
        <View style={{ marginTop: space.xs }}>
          {withPhone.length ? (
            <Row wrap gap={space.xs} style={{ marginBottom: space.sm }}>
              {withPhone.map((f) => (
                <Chip key={f.id} icon="person-outline" label={`${f.name.split(' ')[0]} · ${f.relation}`} selected={value.familyMemberId === f.id} onPress={() => onChange({ ...value, name: f.name, phone: f.phone!, familyMemberId: f.id })} />
              ))}
            </Row>
          ) : null}
          <Field label="Their name" placeholder="e.g. Mama Ngozi" value={value.name} onChangeText={(t) => onChange({ ...value, name: t, familyMemberId: undefined })} maxLength={40} />
          <Field label="Their phone" placeholder="0803 000 0000" keyboardType="phone-pad" value={value.phone} onChangeText={(t) => onChange({ ...value, phone: t, familyMemberId: undefined })} maxLength={16} />
        </View>
      ) : null}
    </View>
  );
}

/** Change who meets the artisan, after paying (until they arrive). */
export function MeetSheet({ job, visible, onClose }: { job: Job; visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const sheet = useSheet();
  const setMeetPlan = useStore((s) => s.setMeetPlan);
  const family = useStore((s) => s.customers.find((x) => x.id === job.customerId)?.family);
  const [m, setM] = useState<MeetChoice>(meetFrom(job));
  useEffect(() => {
    if (visible) setM(meetFrom(job));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  const save = () => {
    const r = setMeetPlan(job.id, m.meet, contactOf(m));
    if (!r.ok) return showMessage('Not saved', r.error);
    onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} accessibilityLabel="Close" style={[{ flex: 1, backgroundColor: 'rgba(5,18,45,0.55)' }, sheet.backdrop]}>
        <Pressable onPress={() => undefined} style={[{ backgroundColor: c.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '92%' }, sheet.panel]}>
          <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xl, gap: space.md }} keyboardShouldPersistTaps="handled">
            <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: c.border }} />
            <MeetChooser value={m} onChange={setM} family={family} />
            <Button title="Save" icon="checkmark-circle" disabled={!!meetProblem(m)} onPress={save} />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function CodeDigits({ code }: { code: string }) {
  const { c } = useTheme();
  return (
    <Row gap={space.sm} style={{ justifyContent: 'center' }}>
      {code.split('').map((d, i) => (
        <View key={i} style={{ width: 52, height: 60, borderRadius: radius.md, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center' }}>
          <Txt v="h1" style={{ fontSize: 30, letterSpacing: 0 }}>
            {d}
          </Txt>
        </View>
      ))}
    </Row>
  );
}

/** What Sleek checked at the door: time, distance, selfie match. Shown to both sides and to Sleek. */
export function ArrivalFacts({ job }: { job: Job }) {
  const { c } = useTheme();
  const a = job.arrival;
  if (!a?.arrivedAt) return null;
  const facts: [string, string, boolean][] = [
    ['time-outline', `Checked in ${time(a.arrivedAt)}`, true],
    ['location-outline', a.location?.distanceKm != null ? `${Math.round(a.location.distanceKm * 1000)} m from the address` : 'At the address', true],
  ];
  if (a.selfie) facts.push(['scan-outline', `Face ${a.selfie.passed ? 'matched' : 'didn’t match'} · ${Math.round(a.selfie.score * 100)}%`, a.selfie.passed]);
  if (a.clearedAt) facts.push(['key-outline', a.clearedBy === 'code' ? 'Door code correct' : a.clearedBy === 'customer' ? 'You let them start' : 'Cleared by Sleek support', true]);
  return (
    <Row gap={space.md} style={{ alignItems: 'center' }}>
      {a.selfie ? <Image source={{ uri: a.selfie.uri }} style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.neutralSoft }} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        {facts.map(([icon, text, good]) => (
          <Row key={text} gap={6}>
            <Icon name={icon} size={14} color={good ? c.success : c.danger} />
            <Txt v="small">{text}</Txt>
          </Row>
        ))}
      </View>
    </Row>
  );
}

/**
 * Customer's arrival card on the job page: the door code (or who has it), the artisan's
 * check-in, "let them start" when nobody is home, and the no-show wait.
 */
export function DoorCodeCard({ job, artisan }: { job: Job; artisan: Artisan }) {
  const { c } = useTheme();
  const confirmArrival = useStore((s) => s.confirmArrival);
  const resendDoorCode = useStore((s) => s.resendDoorCode);
  const runningLate = useStore((s) => s.runningLate);
  const [changing, setChanging] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);
  const a = job.arrival;
  if (!a || job.status !== 'funded' || a.clearedAt) return null;
  const w = job.workerId ? artisan.workers.find((x) => x.id === job.workerId) : undefined;
  const who = (w?.name ?? artisan.businessName ?? artisan.name).split(' ')[0];
  const stage = arrivalStage(job, now);
  const run = (r: { ok: boolean; error?: string }) => (!r.ok ? showMessage('Not done', r.error ?? '') : undefined);
  const notThem = () => run(confirmArrival(job.id, false));

  if (stage === 'locked') {
    return <Banner tone="danger" icon="shield-outline" title="Don’t let them start yet" body={`${a.lockReason === 'codes' ? 'Too many wrong door codes.' : a.lockReason === 'face' ? 'The face at the door didn’t match.' : 'You said it’s not them.'} Sleek support is calling you now.`} />;
  }

  const atDoor = !!a.arrivedAt;
  const readyAt = noShowReadyAt(job);
  return (
    <Card style={{ gap: space.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={space.sm}>
          <Icon name="key-outline" size={18} color={c.primaryStrong} />
          <Txt v="bodyStrong">{atDoor ? `${who} is at the door` : 'Door code'}</Txt>
        </Row>
        {!atDoor ? (
          <Pressable onPress={() => setChanging(true)} accessibilityRole="button" hitSlop={8}>
            <Txt v="small" color={c.primaryStrong} style={{ fontWeight: '600' }}>
              Change
            </Txt>
          </Pressable>
        ) : null}
      </Row>

      {atDoor ? <ArrivalFacts job={job} /> : null}

      {stage === 'selfie' ? (
        <Txt v="small" muted>
          Checking their face against their verified ID…
        </Txt>
      ) : null}

      {a.meet === 'remote' ? (
        stage === 'waiting_customer' ? (
          <View style={{ gap: space.sm }}>
            <Row gap={space.md}>
              <ProviderPhoto a={artisan} style={{ width: 44, height: 44, borderRadius: 22 }} textSize={16} />
              <Txt v="small" style={{ flex: 1 }}>
                Same person as in the app? Only then let them start.
              </Txt>
            </Row>
            <Button title={`Yes, let ${who} start`} icon="checkmark-circle" onPress={() => run(confirmArrival(job.id, true))} />
            <Button variant="secondary" title="That’s not them" icon="alert-circle-outline" onPress={notThem} />
          </View>
        ) : !atDoor ? (
          <Txt v="small" muted>
            Nobody will be home. When {who} checks in, you’ll see their selfie and location here and let them start.
          </Txt>
        ) : null
      ) : (
        <View style={{ gap: space.sm }}>
          <CodeDigits code={a.code} />
          <Txt v="small" muted center>
            {a.meet === 'someone' && a.contact ? `Sent to ${a.contact.name} (${maskPhone(a.contact.phone)}) with ${who}’s photo.` : `Give it to ${who} only after their face matches the photo.`}
          </Txt>
          {a.meet === 'someone' && !atDoor ? <Button small variant="secondary" icon="chatbubble-outline" title="Text the code again" onPress={() => run(resendDoorCode(job.id))} /> : null}
          {stage === 'code' ? (
            <>
              <Row gap={space.md}>
                <ProviderPhoto a={artisan} style={{ width: 44, height: 44, borderRadius: 22 }} textSize={16} />
                <Txt v="small" style={{ flex: 1 }}>
                  {a.wrongCodes ? `${a.wrongCodes} wrong ${a.wrongCodes === 1 ? 'code' : 'codes'} so far, ${codeTriesLeft(a)} left. ` : ''}Not the person in the app? Don’t give the code.
                </Txt>
              </Row>
              <Row gap={space.sm}>
                <View style={{ flex: 1 }}>
                  <Button small variant="secondary" title="Let them start" onPress={() => run(confirmArrival(job.id, true))} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button small variant="secondary" title="Not them" onPress={notThem} />
                </View>
              </Row>
            </>
          ) : null}
        </View>
      )}

      {a.late ? (
        <Row gap={6}>
          <Icon name="walk-outline" size={14} color={c.textMuted} />
          <Txt v="small" muted style={{ flex: 1 }}>
            {who} knows you’re running late and will wait {a.late.minutes} more minutes.
          </Txt>
        </Row>
      ) : !runningLateProblem(job, LATE_OPTIONS[0], now) ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="small" muted>
            Running late?
          </Txt>
          <Row gap={space.xs}>
            {LATE_OPTIONS.map((m) => (
              <Chip key={m} icon="time-outline" label={`${m} min`} onPress={() => run(runningLate(job.id, m))} />
            ))}
          </Row>
        </Row>
      ) : null}
      {a.nobodyAt && readyAt ? (
        <Banner tone="warning" icon="hourglass-outline" body={`${who} is waiting at your door until ${time(new Date(readyAt).toISOString())}. If nobody comes, it’s a no-show and the booking fee goes to them.`} />
      ) : null}
      <MeetSheet job={job} visible={changing} onClose={() => setChanging(false)} />
    </Card>
  );
}

/** After a no-show: what happened and the appeal, on the job page. */
export function NoShowCard({ job, party }: { job: Job; party: 'customer' | 'artisan' }) {
  const n = job.noShow;
  if (!n) return null;
  const ap = n.appeal;
  const body =
    party === 'customer'
      ? ap
        ? ap.status === 'open'
          ? 'Your appeal is with Sleek. They check the check-in, selfie, location, chat and timeline.'
          : ap.status === 'reversed'
            ? `Appeal upheld: ${naira(ap.returned ?? 0)} returned to you.`
            : `Appeal not upheld. ${ap.note ?? ''}`
        : `${n.refunded ? `${naira(n.refunded)} refunded. ` : ''}Think it’s wrong? Appeal by ${day(new Date(new Date(n.at).getTime() + NO_SHOW_APPEAL_DAYS * 86_400_000).toISOString())}.`
      : ap
        ? ap.status === 'open'
          ? 'The customer appealed. Sleek is checking the proof.'
          : ap.status === 'reversed'
            ? `Sleek upheld the customer’s appeal. ${ap.note ?? ''}`
            : 'Sleek checked the proof: the no-show stands.'
        : n.payout?.status === 'held'
          ? `${naira(n.payout.amount)} is protected in Sleek Protect Pay. It comes to your earnings on ${day(n.payout.releaseAt)}, unless the customer wins an appeal.`
          : `${naira(n.payout?.amount ?? n.artisanNet)} is in your earnings.`;
  return <Banner tone={ap?.status === 'reversed' ? 'success' : 'warning'} icon="hourglass-outline" title="Closed as a no-show" body={body} action="Details" onAction={() => router.push({ pathname: '/no-show/[id]', params: { id: job.id } })} />;
}
