import { router, useLocalSearchParams } from 'expo-router';
import { artisanPhotoKey } from '../../components/providers';
import { WhyRule } from '../../components/WhyRule';
import { Select } from '../../components/Select';
import { DatePicker } from '../../components/DatePicker';
import React, { useMemo, useState } from 'react';
import { PhotoTile } from '../../components/kit';
import { tradeInfo } from '../../data/tradeInfo';
import { tradePhotoKey } from '../../data/photos';
import { Image, Pressable, ScrollView, TextInput, View } from 'react-native';
import { AddressConfirm } from '../../components/AddressConfirm';
import { showMessage } from '../../components/domain';
import { VoiceChip, VoiceRecorder, type VoiceClip } from '../../components/VoiceNote';
import { Avatar, Banner, Button, Chip, Icon, Row, Screen, Txt } from '../../components/ui';
import { isMinor } from '../../domain/age';
import { readyForWork } from '../../domain/activation';
import { customerNeedsFaceCheck } from '../../domain/starter';
import { PriceGuide } from '../../components/PriceGuide';
import { category } from '../../data/categories';
import { suggestSlots } from '../../domain/availability';
import { detectKind, FEE_LABEL, REQUEST_KINDS, upfrontRule } from '../../domain/fees';
import { DURATION_CHOICES } from '../../domain/longJob';
import { moderateMessage } from '../../domain/moderation';
import { bayesianRating } from '../../domain/trust';
import type { Artisan, CapturedMedia, FeeType, Job, RequestKind, TimeWindow } from '../../domain/types';
import { useMyCustomer, useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { requestCapture } from '../../utils/captureBus';
import { day, naira, time } from '../../utils/format';

const WHEN = [
  { k: 0, label: 'As soon as possible' },
  { k: 1, label: 'Tomorrow' },
  { k: 2, label: 'This week' },
  { k: 7, label: 'Next week' },
  { k: -1, label: 'Pick a date' },
] as const;

/** Earliest free 2-hour slot from `fromDay`, looking up to 7 days ahead. */
function earliest(jobs: Job[], a: Artisan, categoryId: string, fromDay: number): TimeWindow | undefined {
  for (let k = 0; k < 7; k++) {
    const d = new Date();
    d.setDate(d.getDate() + fromDay + k);
    const s = suggestSlots(jobs, a, categoryId, d, 120, Date.now())[0];
    if (s) return s;
  }
  return undefined;
}

/**
 * Booking in two questions: what you need (type it, or say it in a voice note)
 * and when. The artisan accepts, then the chat opens: fees and the price are
 * agreed there.
 */
export default function Book() {
  const { c } = useTheme();
  const { id, categoryId, description: preDesc, rebook } = useLocalSearchParams<{ id: string; categoryId: string; description?: string; rebook?: string }>();
  const artisan = useStore((s) => s.artisans.find((a) => a.id === id));
  const jobs = useStore((s) => s.jobs);
  const createJob = useStore((s) => s.createJob);
  const logCapture = useStore((s) => s.logCapture);
  const me = useMyCustomer();
  const [desc, setDesc] = useState(preDesc ?? '');
  const [voice, setVoice] = useState<VoiceClip | null>(null);
  const [photos, setPhotos] = useState<CapturedMedia[]>([]);
  const [when, setWhen] = useState<number>(0);
  const [date, setDate] = useState<Date | null>(null);
  const [timeIdx, setTimeIdx] = useState(0);
  const [kindPick, setKindPick] = useState<RequestKind | null>(null);
  const [days, setDays] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [addrIdx, setAddrIdx] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const cat = category(categoryId);
  // A date the customer picked: that day's free times, to choose from.
  const times = useMemo(() => (artisan && when === -1 && date ? suggestSlots(jobs, artisan, categoryId, date, 120, Date.now()) : []), [artisan, jobs, categoryId, when, date]);
  const slot = useMemo(() => (!artisan ? undefined : when === -1 ? times[timeIdx] ?? times[0] : earliest(jobs, artisan, categoryId, when)), [artisan, jobs, categoryId, when, times, timeIdx]);

  if (!artisan || !me) return <Screen title="Book">{<Txt>Not found.</Txt>}</Screen>;
  const name = artisan.businessName ?? artisan.name.split(' ')[0];
  const kind = kindPick ?? detectKind(`${desc} ${voice?.transcript ?? ''}`);
  const rule = upfrontRule(artisan, categoryId, kind);

  const addPhoto = () =>
    requestCapture('issue_photo', (uri) => {
      const m = logCapture('issue_photo', uri);
      setPhotos((p) => [...p, m]);
    });

  const needsFace = customerNeedsFaceCheck(me);
  const verified = readyForWork(artisan);
  const submit = () => {
    if (needsFace) return router.push('/verify-customer');
    if (!voice && desc.trim().length < 8) return setError('Tell the artisan what you need: type a sentence or record a voice note.');
    if (desc.trim()) {
      const mod = moderateMessage(desc);
      if (!mod.allowed) return setError(mod.warning!);
    }
    if (when === -1 && !date) return setError('Pick a date on the calendar.');
    if (!slot) return setError(when === -1 ? `${name} isn’t free that day. Pick another date.` : `${name} has no free time then. Try a later option.`);
    if (!me?.addresses[addrIdx]) return setError('Add your address in Settings first.');
    // Make sure the work happens at the right place before anything is sent.
    setConfirming(true);
  };
  const send = () => {
    setConfirming(false);
    if (!slot) return;
    const description = desc.trim() || 'Voice note: see the recording.';
    const res = createJob({ artisanId: artisan.id, categoryId, title: description.split(/[.!?\n]/)[0].slice(0, 48) || cat.name, description, window: slot, addressIndex: addrIdx, issuePhotos: photos, voiceNote: voice ?? undefined, requestKind: kind, days });
    if (!res.ok) return showMessage('Could not send', res.error);
    router.replace({ pathname: '/chat/[id]', params: { id: res.value } });
  };

  return (
    <Screen
      title={rebook ? `Book ${name} again` : `Book ${name}`}
      footer={
        <View style={{ gap: 6 }}>
          <Button title={needsFace ? 'Do your face check to book' : 'Send request'} icon={needsFace ? 'scan-outline' : 'paper-plane'} onPress={submit} />
          <Txt v="tiny" muted center>
            {rule && rule.type !== 'none' ? `Nothing is charged until ${name} accepts.` : 'Nothing to pay first. The price is agreed in the chat.'}
          </Txt>
        </View>
      }
    >
      <AddressConfirm
        visible={confirming}
        title="Is this where the work is?"
        address={me?.addresses[addrIdx] ? { who: `For ${name}`, label: me.addresses[addrIdx].label, lines: [me.addresses[addrIdx].line1, [me.addresses[addrIdx].area, me.addresses[addrIdx].city].filter(Boolean).join(', '), me.addresses[addrIdx].landmark ? `Landmark: ${me.addresses[addrIdx].landmark}` : ''] } : null}
        note={`${name} only sees it after your payment is protected in Sleek Protect Pay.`}
        confirmLabel="Yes, send request"
        onConfirm={send}
        onChange={() => setConfirming(false)}
        onClose={() => setConfirming(false)}
      />
      <PhotoTile k={tradePhotoKey(categoryId)} icon={cat.icon} title={cat.name} subtitle={verified ? 'Sleek Verified · protected by Sleek Protect Pay' : 'Protected by Sleek Protect Pay'} height={120} style={{ marginBottom: tradeInfo(categoryId) ? 6 : space.lg }} />
      {tradeInfo(categoryId) ? (
        <Txt v="small" muted style={{ marginBottom: space.lg }}>
          {tradeInfo(categoryId)!.description}
        </Txt>
      ) : null}
      {needsFace ? (
        <View style={{ marginBottom: space.md }}>
          <Banner tone="primary" icon="scan-outline" title="Your face check" body="Before your first booking: a quick live face check. About a minute, no ID card." />
        </View>
      ) : null}
      <Row gap={space.md} style={{ alignItems: 'center' }}>
        <Avatar name={artisan.businessName ?? artisan.name} color={artisan.avatarColor} photo={artisanPhotoKey(artisan)} />
        <View style={{ flex: 1 }}>
          <Txt v="bodyStrong">{artisan.businessName ?? artisan.name}</Txt>
          <Txt v="small" muted>
            {cat.name} · ★ {bayesianRating(artisan.stats.ratingSum, artisan.stats.ratingCount).toFixed(1)} · {artisan.area}
          </Txt>
        </View>
        {verified ? <Icon name="shield-checkmark" color={c.success} /> : null}
      </Row>
      {me ? (
        <View style={{ marginTop: space.lg }}>
          <PriceGuide plain categoryId={categoryId} city={me.city} area={me.area} from={{ name: artisan.businessName ?? artisan.name.split(' ')[0], amount: artisan.startingPrices[categoryId] }} />
        </View>
      ) : null}

      <Txt v="h2" style={{ marginTop: space.xl }}>
        What do you need?
      </Txt>
      <View style={{ marginTop: space.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, borderRadius: radius.lg, padding: space.md }}>
        <TextInput
          value={desc}
          onChangeText={(t) => {
            setDesc(t);
            setError(null);
          }}
          placeholder={cat.id === 'mechanic' ? 'e.g. My car won’t start, it makes a clicking noise' : 'Describe the problem in your own words'}
          placeholderTextColor={c.textMuted}
          multiline
          style={{ minHeight: 96, color: c.text, fontSize: 16, textAlignVertical: 'top' }}
          accessibilityLabel="Describe the problem"
        />
        {voice ? (
          <View style={{ marginTop: space.sm }}>
            <VoiceChip clip={voice} onRemove={() => setVoice(null)} />
          </View>
        ) : null}
        {photos.length ? (
          <ScrollView horizontal contentContainerStyle={{ gap: 8, marginTop: space.sm }}>
            {photos.map((p) => (
              <Image key={p.id} source={{ uri: p.uri }} style={{ width: 64, height: 64, borderRadius: radius.md }} />
            ))}
          </ScrollView>
        ) : null}
      </View>
      <Row gap={space.sm} style={{ marginTop: space.sm }}>
        {!voice ? <VoiceRecorder onDone={setVoice} /> : null}
        <Pressable onPress={addPhoto} accessibilityRole="button" style={{ flex: voice ? 1 : 0, minWidth: 120, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: radius.md, backgroundColor: c.primarySoft }}>
          <Icon name="camera" size={20} color={c.primary} />
          <Txt v="bodyStrong" color={c.primary}>
            Photo
          </Txt>
        </Pressable>
      </Row>

      <Txt v="h2" style={{ marginTop: space.xl }}>
        What kind of request?
      </Txt>
      <Row wrap gap={8} style={{ marginTop: space.sm }}>
        {REQUEST_KINDS.map((k) => (
          <Chip key={k.id} icon={k.icon} label={k.label} selected={kind === k.id} onPress={() => setKindPick(k.id)} />
        ))}
      </Row>
      <FeeLine name={name} rule={rule} />

      <Txt v="h2" style={{ marginTop: space.xl }}>
        How long might it take?
      </Txt>
      <Row wrap gap={8} style={{ marginTop: space.sm }}>
        {DURATION_CHOICES.map((d) => (
          <Chip key={d.days} label={d.label} selected={days === d.days} onPress={() => setDays(d.days)} />
        ))}
      </Row>
      {days > 1 ? (
        <Txt v="tiny" muted style={{ marginTop: 6 }}>
          {name} confirms the exact days before you pay. You get an update every day.
        </Txt>
      ) : null}

      {me?.addresses.length ? (
        <>
          <Txt v="h2" style={{ marginTop: space.xl }}>
            Where?
          </Txt>
          <Row wrap gap={8} style={{ marginTop: space.sm }}>
            {me.addresses.map((a, i) => (
              <Chip key={`${a.label}${i}`} icon="location-outline" label={a.label} selected={addrIdx === i} onPress={() => setAddrIdx(i)} />
            ))}
          </Row>
          <Txt v="small" muted style={{ marginTop: 6 }}>
            {me.addresses[addrIdx]?.line1}, {me.addresses[addrIdx]?.area}, {me.addresses[addrIdx]?.city}
          </Txt>
        </>
      ) : null}

      <Txt v="h2" style={{ marginTop: space.xl }}>
        When?
      </Txt>
      <View style={{ marginTop: space.sm }}>
        <Select
          options={WHEN.map((w) => ({ value: String(w.k), label: w.label }))}
          value={String(when)}
          onChange={(v) => {
            setWhen(Number(v));
            setError(null);
          }}
        />
      </View>
      {when === -1 ? (
        <View style={{ marginTop: space.md, gap: space.md }}>
          <DatePicker
            value={date}
            onChange={(d) => {
              setDate(d);
              setTimeIdx(0);
              setError(null);
            }}
            isOff={(d) => !artisan.workingHours[d.getDay()]}
          />
          {date && times.length ? (
            <View>
              <Txt v="small" muted>
                Free times on {day(times[0].start)}
              </Txt>
              <Row wrap gap={8} style={{ marginTop: 6 }}>
                {times.map((t, i) => (
                  <Chip key={t.start} label={time(t.start)} selected={i === timeIdx} onPress={() => setTimeIdx(i)} />
                ))}
              </Row>
            </View>
          ) : null}
        </View>
      ) : null}
      {when !== -1 || date ? (
        <Row gap={6} style={{ marginTop: space.md, alignItems: 'center' }}>
          <Icon name={slot ? 'calendar' : 'alert-circle-outline'} size={16} color={slot ? c.primary : c.warning} />
          <Txt v="small" color={slot ? c.text : c.warning} style={{ flex: 1 }}>
            {slot
              ? when === -1
                ? `${day(slot.start)}, ${time(slot.start)}. You can still agree the exact time in chat.`
                : `Earliest: ${day(slot.start)}, ${time(slot.start)}. You can agree the exact time in chat.`
              : when === -1
                ? `${name} is fully booked that day. Pick another date.`
                : `${name} has no free time in that week.`}
          </Txt>
        </Row>
      ) : (
        <Txt v="small" muted style={{ marginTop: space.sm }}>
          Days {name} doesn’t work are greyed out.
        </Txt>
      )}
      {error ? (
        <Txt v="small" color={c.danger} style={{ marginTop: space.md }}>
          {error}
        </Txt>
      ) : null}
      {isMinor(me) ? (
        <View style={{ marginTop: space.lg }}>
          <Banner tone="info" icon="people-outline" body="You’re under 18: an adult (your parent, guardian or another adult in the home) should be there when the professional comes." />
        </View>
      ) : null}
      <Row gap={8} style={{ marginTop: space.lg, justifyContent: 'space-between' }}>
        <Txt v="tiny" muted style={{ flex: 1 }}>
          Your address and number stay private until a payment is protected in Sleek Protect Pay.
        </Txt>
        <WhyRule id="contacts" />
      </Row>
    </Screen>
  );
}

/** What this pro charges before anything happens, for this kind of request. */
function FeeLine({ name, rule }: { name: string; rule: ReturnType<typeof upfrontRule> }) {
  const { c } = useTheme();
  const has = rule && rule.type !== 'none';
  return (
    <Row gap={10} style={{ marginTop: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: has ? c.primarySoft : c.surface }}>
      <Icon name={has ? 'shield-checkmark' : 'checkmark-circle-outline'} size={20} color={has ? c.primary : c.success} />
      <View style={{ flex: 1 }}>
        <Txt v="bodyStrong">{has ? `${FEE_LABEL[rule!.type as FeeType]} ${naira(rule!.amount)}` : 'Nothing to pay first'}</Txt>
        <Txt v="small" muted>
          {has ? `Set by ${name}. Paid before anything happens, and protected.${rule!.credit ? ' Comes off the job price if you go ahead.' : ''}` : 'You agree the price in the chat.'}
        </Txt>
      </View>
    </Row>
  );
}
