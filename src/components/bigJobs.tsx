import { router } from 'expo-router';
import React, { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { canPostUpdate, dayOf, daysLabel, isLongJob, jobDays, MAX_DAYS, missedUpdates } from '../domain/longJob';
import { canAskNextPart, canPayNextPart, heldPart, nextDuePart, paidSoFar, partLabel, planTotal } from '../domain/payPlan';
import type { CapturedMedia, Job } from '../domain/types';
import { useStore } from '../store';
import { radius, space, useTheme } from '../theme';
import { requestCapture } from '../utils/captureBus';
import { day, naira } from '../utils/format';
import { showMessage } from './domain';
import { TintIcon } from './kit';
import { Button, Card, Chip, Field, Icon, Row, Txt } from './ui';

/**
 * Jobs that run over several days: the artisan confirms the working days before
 * payment, then posts an update each day. The customer follows along here.
 */
export function WorkDaysCard({ job, party }: { job: Job; party: 'customer' | 'artisan' }) {
  const { c } = useTheme();
  const setJobDays = useStore((s) => s.setJobDays);
  const postDayUpdate = useStore((s) => s.postDayUpdate);
  const logCapture = useStore((s) => s.logCapture);
  const [draftDays, setDraftDays] = useState(jobDays(job));
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<CapturedMedia | undefined>();
  const before = job.status === 'requested' || job.status === 'price_agreed';
  const now = Date.now();
  const days = jobDays(job);

  // Before payment: the artisan confirms how many days (shown for every job, so a "one day" request can grow).
  if (before) {
    if (party !== 'artisan') {
      return isLongJob(job) ? (
        <Card style={{ marginTop: space.md }}>
          <Row gap={space.md}>
            <TintIcon name="calendar-outline" tint="sky" size={40} />
            <View style={{ flex: 1 }}>
              <Txt v="bodyStrong">{days} working days</Txt>
              <Txt v="small" muted>
                From {day(job.window.start)}. You get an update every day.
              </Txt>
            </View>
          </Row>
        </Card>
      ) : null;
    }
    const changed = draftDays !== days;
    return (
      <Card style={{ marginTop: space.md }}>
        <Row gap={space.md}>
          <TintIcon name="calendar-outline" tint="sky" size={40} />
          <View style={{ flex: 1 }}>
            <Txt v="bodyStrong">How many working days?</Txt>
            <Txt v="small" muted>
              Confirm before the customer pays. The days are blocked on your calendar.
            </Txt>
          </View>
        </Row>
        <Row gap={space.md} style={{ marginTop: space.md, justifyContent: 'center' }}>
          <StepBtn icon="remove" label="Fewer days" disabled={draftDays <= 1} onPress={() => setDraftDays((d) => Math.max(1, d - 1))} />
          <Txt v="h2" style={{ minWidth: 90, textAlign: 'center' }}>
            {draftDays} {draftDays === 1 ? 'day' : 'days'}
          </Txt>
          <StepBtn icon="add" label="More days" disabled={draftDays >= MAX_DAYS} onPress={() => setDraftDays((d) => Math.min(MAX_DAYS, d + 1))} />
        </Row>
        {draftDays >= 14 ? (
          <Txt v="small" muted style={{ textAlign: 'center', marginTop: 4 }}>
            {daysLabel(draftDays).split(' · ')[1]}
          </Txt>
        ) : null}
        <Row wrap gap={6} style={{ marginTop: space.sm, justifyContent: 'center' }}>
          {[
            { label: '−1 week', d: -7 },
            { label: '+1 week', d: 7 },
            { label: '+1 month', d: 30 },
          ].map((x) => (
            <Chip key={x.label} label={x.label} onPress={() => setDraftDays((d) => Math.max(1, Math.min(MAX_DAYS, d + x.d)))} />
          ))}
        </Row>
        {changed ? (
          <Button
            small
            title="Save working days"
            style={{ marginTop: space.md }}
            onPress={() => {
              const r = setJobDays(job.id, draftDays);
              if (!r.ok) showMessage('Not saved', r.error);
            }}
          />
        ) : null}
      </Card>
    );
  }

  if (!isLongJob(job) || job.status === 'cancelled' || job.status === 'declined') return null;
  const today = job.status === 'in_progress' ? dayOf(job, now) : job.startedAt ? days : 0;
  const can = canPostUpdate(job, now);
  const missed = missedUpdates(job, now);
  const updates = [...(job.dayUpdates ?? [])].sort((a, b) => b.day - a.day);

  return (
    <Card style={{ marginTop: space.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="bodyStrong">{job.status === 'in_progress' ? `Day ${today} of ${days}` : job.status === 'funded' ? `${days} working days` : `${days}-day job`}</Txt>
        <Txt v="small" muted>
          {(job.dayUpdates ?? []).length} update{(job.dayUpdates ?? []).length === 1 ? '' : 's'}
        </Txt>
      </Row>
      <Row gap={4} style={{ marginTop: space.sm }}>
        {Array.from({ length: days }, (_, i) => {
          const d = i + 1;
          const has = (job.dayUpdates ?? []).some((u) => u.day === d);
          return <View key={d} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: has ? c.primary : d <= today ? c.primarySoft : c.border }} />;
        })}
      </Row>
      {party === 'customer' && missed.length ? (
        <Txt v="tiny" color={c.warning} style={{ marginTop: 6 }}>
          No update for day {missed.join(', ')}. Ask in the chat.
        </Txt>
      ) : null}

      {party === 'artisan' && job.status === 'in_progress' ? (
        can.ok ? (
          <View style={{ marginTop: space.md }}>
            <Field label={`Today’s update (day ${today})`} placeholder="What did you get done today?" value={note} onChangeText={setNote} />
            {photo ? <Image source={{ uri: photo.uri }} style={{ width: 72, height: 72, borderRadius: radius.md, marginBottom: space.sm }} /> : null}
            <Row gap={space.sm}>
              <Button small full={false} variant="secondary" icon="camera-outline" title={photo ? 'Retake' : 'Photo'} style={{ flex: 1 }} onPress={() => requestCapture('proof_of_work', (uri) => setPhoto(logCapture('proof_of_work', uri, job.id)), job.id)} />
              <Button
                small
                full={false}
                icon="send"
                title="Post update"
                style={{ flex: 2 }}
                onPress={() => {
                  const r = postDayUpdate(job.id, note, photo);
                  if (!r.ok) return showMessage('Not posted', r.error);
                  setNote('');
                  setPhoto(undefined);
                }}
              />
            </Row>
          </View>
        ) : (
          <Row gap={6} style={{ marginTop: space.md }}>
            <Icon name="checkmark-circle" size={16} color={c.success} />
            <Txt v="small" muted>
              {can.reason}
            </Txt>
          </Row>
        )
      ) : null}

      {updates.slice(0, 4).map((u) => (
        <Row key={u.id} gap={space.md} style={{ marginTop: space.md, alignItems: 'flex-start' }}>
          {u.photo ? <Image source={{ uri: u.photo.uri }} style={{ width: 48, height: 48, borderRadius: radius.sm }} /> : <TintIcon name="document-text-outline" tint="sky" size={48} />}
          <View style={{ flex: 1 }}>
            <Txt v="small" style={{ fontWeight: '700' }}>
              Day {u.day} · {day(u.at)}
            </Txt>
            <Txt v="small">{u.note}</Txt>
          </View>
        </Row>
      ))}
    </Card>
  );
}

/** Paying in parts: each part is protected before its stage of work. */
export function PayPartsCard({ job, party }: { job: Job; party: 'customer' | 'artisan' }) {
  const { c } = useTheme();
  const askNextPart = useStore((s) => s.askNextPart);
  const [note, setNote] = useState('');
  const [asking, setAsking] = useState(false);
  const plan = job.payPlan;
  if (!plan) return null;
  const count = plan.parts.length;
  const held = heldPart(job);
  const due = nextDuePart(job);
  const total = planTotal(job);
  const paid = paidSoFar(job);
  const STATUS = { due: 'To pay later', held: 'Protected', released: 'Paid to the pro', refunded: 'Refunded' } as const;

  return (
    <Card style={{ marginTop: space.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="bodyStrong">Paying in {count} parts</Txt>
        <Txt v="small" muted>
          {naira(paid)} of {naira(total)}
        </Txt>
      </Row>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: c.border, marginTop: space.sm, overflow: 'hidden' }}>
        <View style={{ width: `${Math.round((paid / Math.max(1, total)) * 100)}%`, height: 6, backgroundColor: c.primary }} />
      </View>
      {plan.parts.map((p) => {
        const tone = p.status === 'released' ? c.success : p.status === 'held' ? c.primary : c.textMuted;
        return (
          <Row key={p.id} gap={space.md} style={{ marginTop: space.md }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: tone, backgroundColor: p.status === 'released' ? c.success : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              {p.status === 'released' ? (
                <Icon name="checkmark" size={16} color="#FFFFFF" />
              ) : (
                <Txt v="tiny" color={tone} style={{ fontWeight: '800' }}>
                  {p.n}
                </Txt>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Txt v="small" style={{ fontWeight: '700' }}>
                Part {p.n} · {partLabel(p, count)}
              </Txt>
              <Txt v="tiny" color={tone}>
                {p.status === 'held' && p.askedAt ? 'Stage done · waiting for the next part' : STATUS[p.status]}
              </Txt>
            </View>
            <Txt v="bodyStrong">{naira(p.amount)}</Txt>
          </Row>
        );
      })}

      {party === 'customer' && canPayNextPart(job) ? (
        <View style={{ marginTop: space.md, gap: 6 }}>
          {held?.askNote ? (
            <Txt v="small" muted>
              Stage {held.n}: “{held.askNote}”
            </Txt>
          ) : null}
          <Button title={`Approve stage ${held!.n} & pay part ${due!.n}`} icon="lock-closed" onPress={() => router.push({ pathname: '/escrow/[id]', params: { id: job.id, next: '1' } })} />
          <Txt v="tiny" muted center>
            Not happy with this stage? Raise it in the chat or open a dispute first.
          </Txt>
        </View>
      ) : null}

      {party === 'artisan' && canAskNextPart(job) ? (
        asking ? (
          <View style={{ marginTop: space.md }}>
            <Field label={`What’s done in stage ${held!.n}?`} placeholder="e.g. Walls plastered and first coat of paint" value={note} onChangeText={setNote} />
            <Button
              small
              title={`Ask for part ${due!.n} · ${naira(due!.amount)}`}
              icon="send"
              onPress={() => {
                const r = askNextPart(job.id, note);
                if (!r.ok) return showMessage('Not sent', r.error);
                setAsking(false);
              }}
            />
          </View>
        ) : (
          <Button small variant="secondary" style={{ marginTop: space.md }} title={`Stage ${held!.n} done · ask for part ${due!.n}`} icon="checkmark-done-outline" onPress={() => setAsking(true)} />
        )
      ) : null}
      {party === 'artisan' && job.status === 'in_progress' && held?.askedAt && due ? (
        <Txt v="tiny" muted style={{ marginTop: space.sm }}>
          Work is paused until the customer pays part {due.n}. Your part {held.n} is released when they do.
        </Txt>
      ) : null}
    </Card>
  );
}

function StepBtn({ icon, label, disabled, onPress }: { icon: string; label: string; disabled?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}>
      <Icon name={icon} size={20} color={c.primary} />
    </Pressable>
  );
}
