import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform, TextInput, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { ArrivalFacts } from '../../components/arrival';
import { confirmAction, showMessage } from '../../components/domain';
import { Banner, Button, Card, Icon, Row, Screen, Txt } from '../../components/ui';
import { addressPoint, arrivalStage, canCloseNoShow, codeTriesLeft, DOOR_CODE_TRIES, FACE_TRIES, NO_SHOW_TRIP_PCT, NO_SHOW_WAIT_MIN, noShowReadyAt } from '../../domain/arrival';
import { currentPosition } from '../../services/position';
import { useJob, useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { requestCapture } from '../../utils/captureBus';
import { DEMO_CAPTURE } from '../../utils/demo';
import { naira, time } from '../../utils/format';

/**
 * Artisan at the customer's door: check in at the address, a live selfie matched to the
 * verified ID, then the customer's door code (or the customer lets them start from their phone).
 * Nobody there: report it, wait 30 minutes, then close it as a no-show.
 */
export default function Arrive() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const customer = useStore((s) => s.customers.find((x) => x.id === job?.customerId));
  const st = useStore(useShallow((s) => ({ arriveAtJob: s.arriveAtJob, arrivalSelfie: s.arrivalSelfie, enterDoorCode: s.enterDoorCode, reportNobodyHere: s.reportNobodyHere, closeNoShow: s.closeNoShow, startJob: s.startJob })));
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(t);
  }, []);

  if (!job || !customer) return <Screen title="Check in">{<Txt>Not found.</Txt>}</Screen>;
  const a = job.arrival;
  const stage = arrivalStage(job, now);
  const first = customer.name.split(' ')[0];
  const meeter = a?.meet === 'someone' && a.contact ? a.contact.name.split(' ')[0] : first;
  const price = job.pricePool.locked?.amount ?? 0;
  const fee = (job.fees ?? []).filter((f) => f.status === 'held' || f.status === 'released').reduce((t, f) => t + f.amount, 0);
  const readyAt = noShowReadyAt(job);
  const waitMins = readyAt && a?.nobodyAt ? Math.round((readyAt - new Date(a.nobodyAt).getTime()) / 60_000) : NO_SHOW_WAIT_MIN;
  const minsLeft = readyAt ? Math.min(waitMins, Math.max(0, Math.ceil((readyAt - Math.max(now, Date.now())) / 60_000))) : 0;

  const arrive = async () => {
    setBusy(true);
    // Web preview: the demo places you just outside the address. Phones send their real position.
    const ap = addressPoint(job.address);
    const pos = DEMO_CAPTURE && Platform.OS === 'web' ? (ap ? { lat: ap.point[0] + 0.0002, lng: ap.point[1] + 0.0002 } : null) : await currentPosition();
    const r = st.arriveAtJob(job.id, pos);
    setBusy(false);
    if (!r.ok) showMessage('Not checked in', r.error);
  };
  const selfie = () =>
    requestCapture(
      'arrival_selfie',
      async (uri) => {
        setBusy(true);
        const r = await st.arrivalSelfie(job.id, uri);
        setBusy(false);
        if (!r.ok) return showMessage('Selfie not checked', r.error);
        if (!r.value.passed) showMessage('Face didn’t match', (job.arrival?.selfie?.tries ?? 0) + 1 >= FACE_TRIES ? 'Sleek support has been alerted and will call you now. Don’t start work.' : 'Try once more: face the camera in good light, no cap or glasses.');
      },
      job.id,
    );
  const submitCode = () => {
    const r = st.enterDoorCode(job.id, code);
    setCode('');
    if (!r.ok) showMessage('Code not accepted', r.error);
  };
  const nobody = () => confirmAction('Nobody at the door?', `Sleek tells ${first} you’re waiting. After ${NO_SHOW_WAIT_MIN} minutes (from the booked time if you’re early) you can close it as a no-show.`, 'Start the wait', () => {
    const r = st.reportNobodyHere(job.id);
    if (!r.ok) showMessage('Not done', r.error);
  });
  const close = () =>
    confirmAction('Close as a no-show?', `${fee ? `The ${naira(fee)} fee goes to you in full, plus ${naira(Math.round(price * NO_SHOW_TRIP_PCT))} for the trip.` : `${naira(Math.round(price * NO_SHOW_TRIP_PCT))} goes to you for the trip.`} The rest is refunded. ${first} can appeal, and Sleek decides on your check-in, selfie and the chat.`, 'Close as no-show', () => {
      const r = st.closeNoShow(job.id);
      if (!r.ok) return showMessage('Not closed', r.error);
      router.replace({ pathname: '/job/[id]', params: { id: job.id } });
    }, true);
  // Preview only: move the check-in (and the booked time) back so the no-show can be tried without waiting.
  const skipWait = () => {
    const delta = Math.max(0, (readyAt ?? 0) - Date.now()) + 1_000;
    const back = (iso?: string) => (iso ? new Date(new Date(iso).getTime() - delta).toISOString() : iso);
    useStore.setState((s) => ({ jobs: s.jobs.map((x) => (x.id === job.id && x.arrival ? { ...x, window: { ...x.window, start: back(x.window.start)!, end: back(x.window.end)! }, arrival: { ...x.arrival, arrivedAt: back(x.arrival.arrivedAt), nobodyAt: back(x.arrival.nobodyAt), selfie: x.arrival.selfie && { ...x.arrival.selfie, at: back(x.arrival.selfie.at)! }, location: x.arrival.location && { ...x.arrival.location, at: back(x.arrival.location.at)! } } } : x)) }));
    setNow(Date.now());
  };
  const start = () => {
    const r = st.startJob(job.id);
    if (!r.ok) return showMessage('Not started', r.error);
    router.replace({ pathname: '/job/[id]', params: { id: job.id } });
  };

  const step = stage === 'arrive' || stage === 'not_due' ? 0 : stage === 'selfie' ? 1 : stage === 'cleared' ? 3 : 2;
  const steps = [
    { title: 'At the address', body: a?.arrivedAt ? `Checked in ${time(a.arrivedAt)}${a.location?.distanceKm != null ? ` · ${Math.round(a.location.distanceKm * 1000)} m away` : ''}` : 'Sleek checks you’re at the door.' },
    { title: 'Selfie', body: a?.selfie ? (a.selfie.passed ? `Matched your verified ID · ${Math.round(a.selfie.score * 100)}%` : `Didn’t match · ${FACE_TRIES - a.selfie.tries} more try`) : 'Matched to your verified ID.' },
    a?.meet === 'remote' ? { title: `${first} lets you in`, body: 'From their phone. Nobody is at the address.' } : { title: 'Door code', body: `Ask ${meeter} for the 4-digit code.` },
  ];

  return (
    <Screen title="Check in at the door" subtitle={`${job.address.area}, ${job.address.city}`}>
      <Card style={{ gap: space.md }}>
        {steps.map((s, i) => {
          const isDone = i < step;
          const isNow = i === step && stage !== 'locked';
          return (
            <Row key={s.title} gap={space.md} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: isDone ? c.success : isNow ? c.primary : c.neutralSoft }}>
                {isDone ? <Icon name="checkmark" size={16} color="#FFFFFF" /> : <Txt v="small" color={isNow ? '#FFFFFF' : c.textMuted} style={{ fontWeight: '700' }}>{i + 1}</Txt>}
              </View>
              <View style={{ flex: 1 }}>
                <Txt v="bodyStrong" color={isDone || isNow ? c.text : c.textMuted}>
                  {s.title}
                </Txt>
                <Txt v="small" muted>
                  {s.body}
                </Txt>
              </View>
            </Row>
          );
        })}
      </Card>

      <View style={{ marginTop: space.lg, gap: space.sm }}>
        {a?.late && stage !== 'cleared' ? <Banner tone="info" icon="walk-outline" title="Customer is on the way" body={`Running ${a.late.minutes} minutes late. Your wait at the door is ${a.late.minutes} minutes longer.`} /> : null}
        {stage === 'not_due' ? <Banner tone="info" body="You can check in from 1 hour before the agreed time." /> : null}
        {stage === 'arrive' ? <Button title="I’m at the door" icon="location" loading={busy} onPress={arrive} /> : null}
        {stage === 'selfie' ? <Button title={a?.selfie ? 'Take the selfie again' : 'Take a selfie'} icon="camera-outline" loading={busy} onPress={selfie} /> : null}
        {stage === 'code' ? (
          <Card style={{ gap: space.md, alignItems: 'center' }}>
            <Txt v="small" muted center>
              Enter {meeter}’s door code
            </Txt>
            <TextInput
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 4))}
              keyboardType="number-pad"
              maxLength={4}
              placeholder="••••"
              placeholderTextColor={c.textMuted}
              accessibilityLabel="Door code"
              style={{ width: 200, textAlign: 'center', fontSize: 34, fontWeight: '700', letterSpacing: 14, color: c.text, paddingVertical: space.sm, borderRadius: radius.md, borderWidth: 1.5, borderColor: c.primary, backgroundColor: c.primarySoft }}
            />
            <Txt v="tiny" muted>
              {a && a.wrongCodes ? `${codeTriesLeft(a)} of ${DOOR_CODE_TRIES} tries left` : `${DOOR_CODE_TRIES} tries. After that, Sleek support is alerted.`}
            </Txt>
            <Button title="Confirm code" icon="key-outline" disabled={code.length !== 4} onPress={submitCode} />
          </Card>
        ) : null}
        {stage === 'waiting_customer' ? <Banner tone="info" icon="phone-portrait-outline" body={`${first} has your selfie and location. Wait here until they let you start.`} /> : null}
        {stage === 'locked' ? <Banner tone="danger" icon="shield-outline" title="Don’t start work" body="Sleek support has been alerted and will call you and the customer now." /> : null}
        {stage === 'cleared' ? (
          <>
            <Banner tone="success" icon="checkmark-circle" title="You’re checked in" body="Face matched and the arrival is confirmed." />
            <Button title="Start job now" icon="play-outline" onPress={start} />
          </>
        ) : null}
        {a?.arrivedAt && stage !== 'cleared' ? (
          <Card tone="soft">
            <ArrivalFacts job={job} />
          </Card>
        ) : null}
      </View>

      {stage === 'code' || stage === 'waiting_customer' ? (
        <View style={{ marginTop: space.xl, gap: space.sm }}>
          {!a?.nobodyAt ? (
            <Button variant="ghost" title="Nobody at the door?" icon="hourglass-outline" onPress={nobody} />
          ) : canCloseNoShow(job, now) ? (
            <Button variant="danger" title="Close as a no-show" icon="exit-outline" onPress={close} />
          ) : (
            <>
              <Banner tone="warning" icon="hourglass-outline" body={`Waiting until ${time(new Date(readyAt!).toISOString())} (${minsLeft} min left). ${first} has been told.`} />
              {DEMO_CAPTURE ? <Button variant="ghost" small title="Demo: skip the wait (preview only)" onPress={skipWait} /> : null}
            </>
          )}
        </View>
      ) : null}
    </Screen>
  );
}
