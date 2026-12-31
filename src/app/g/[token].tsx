import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { emptyIdForm, IdForm, idFormProblem } from '../../components/IdForm';
import { Logo } from '../../components/Logo';
import { Banner, Button, Card, Field, Icon, Row, Screen, Spacer, Steps, Txt } from '../../components/ui';
import { GUARANTOR_LINK_HOURS, GUARANTOR_VIDEO_MAX_SEC, GUARANTOR_VIDEO_MIN_SEC, guarantorFieldProblems, hoursLeft, linkExpired } from '../../domain/guarantor';
import { isMinor } from '../../domain/age';
import { findByGuarantorToken, useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { DEMO_CAPTURE } from '../../utils/demo';

/**
 * The guarantor's private live link (no Sleek account needed). Valid for 48
 * hours. On camera: full name, occupation, home address and the answer to one
 * random question. Then a photo of their own physical ID. The Sleek team reviews it.
 */
export default function GuarantorLink() {
  const { c } = useTheme();
  const { token } = useLocalSearchParams<{ token: string }>();
  const owner = useStore((s) => findByGuarantorToken(s, token ?? ''));
  const submit = useStore((s) => s.submitGuarantorCheck);
  const g = owner?.guarantor;
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [video, setVideo] = useState<{ uri: string; sec: number } | null>(null);
  const [statedName, setStatedName] = useState(g?.name ?? '');
  const [statedOccupation, setStatedOccupation] = useState(g?.occupation ?? '');
  const [statedAddress, setStatedAddress] = useState('');
  const [answer, setAnswer] = useState('');
  const [fieldErr, setFieldErr] = useState<ReturnType<typeof guarantorFieldProblems>>({});
  const [idForm, setIdForm] = useState(() => emptyIdForm(g?.name ?? ''));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [consent, setConsent] = useState(false);
  const minor = isMinor(owner);

  const who = owner ? ('businessName' in owner && owner.businessName ? `${owner.name} (${owner.businessName})` : owner.name) : '';
  const shell = (body: React.ReactNode, footer?: React.ReactNode) => (
    <Screen title="Guarantor check" back={false} footer={footer}>
      <View style={{ alignItems: 'center', marginBottom: space.md }}>
        <Logo height={34} />
      </View>
      {body}
    </Screen>
  );

  if (!owner || !g) return shell(<Banner tone="danger" icon="alert-circle-outline" title="This link isn’t valid" body="It may have been replaced by a newer link. Ask the person who named you as their guarantor to send a new one from their Sleek app." />);
  if (sent || g.check === 'submitted') return shell(<Banner tone="success" icon="checkmark-circle" title="Thank you, we’ve received it" body={`The Sleek team will review your video and ID within 24 hours. ${owner.name.split(' ')[0]} will be told the result. You can close this page.`} />);
  if (g.check === 'verified') return shell(<Banner tone="success" icon="shield-checkmark" title="Already verified" body={`You’re verified as ${owner.name.split(' ')[0]}’s guarantor. Nothing else to do.`} />);
  if (g.check !== 'link_sent' || linkExpired(g)) return shell(<Banner tone="warning" icon="time-outline" title="This link has expired" body={`Links last ${GUARANTOR_LINK_HOURS} hours. Ask ${owner.name.split(' ')[0]} to send you a new one from their Sleek app.`} />);

  const send = async () => {
    const p = idFormProblem(idForm);
    if (p) return setError(p);
    if (!video) return setError('Record the short video first.');
    setBusy(true);
    const r = await submit(token!, { statedName, statedOccupation, statedAddress, answer, videoUri: video.uri, videoSec: video.sec, idType: idForm.idType, idNumber: idForm.number, idPhotoUri: idForm.docPhotoUri, capturedInApp: true, guardianConsent: minor ? consent : undefined });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setSent(true);
  };

  return shell(
    <>
      <Steps current={step} steps={['About this check', 'Short video', 'Your ID']} />
      <Spacer />
      {step === 0 ? (
        <>
          <Txt v="h2">{who} named you as their guarantor</Txt>
          <Txt muted style={{ marginTop: 6 }}>
            {minor
              ? `They are under 18, so as their parent or legal guardian you are their guarantor, and Sleek needs your consent for them to work on Sleek, a marketplace for verified professionals in Nigeria. Under-18s can only offer trades that aren’t high-risk, work between 7am and 7pm, and deliver by bicycle only. You already confirmed the SMS code. This last step takes about 3 minutes.`
              : 'They want to work on Sleek, a marketplace for verified artisans in Nigeria. A guarantor is someone who knows them well and vouches for them. You already confirmed the SMS code. This last step takes about 3 minutes.'}
          </Txt>
          <Spacer />
          <Card tone="soft">
            {[
              ['videocam-outline', 'Record a short video (10 seconds to 3 minutes) where you say your full name, your occupation, your home address, and answer one question.'],
              ['card-outline', 'Take a photo of your own ID card or passport: the real card, not a screen or photocopy.'],
              ['shield-checkmark-outline', 'The Sleek team reviews it within 24 hours. Your details are used only for this check.'],
            ].map(([icon, text]) => (
              <Row key={icon} gap={space.md} style={{ marginBottom: space.sm }}>
                <Icon name={icon} color={c.primary} />
                <Txt v="small" style={{ flex: 1 }}>
                  {text}
                </Txt>
              </Row>
            ))}
          </Card>
          <Spacer />
          <Banner tone="warning" icon="time-outline" body={`This link expires in ${hoursLeft(g)} hours. If you don’t know ${owner.name.split(' ')[0]}, close this page and don’t continue.`} />
          <Spacer />
          <Button title="Start" onPress={() => setStep(1)} />
        </>
      ) : step === 1 ? (
        <>
          <Txt v="h2">Say these four things on camera</Txt>
          <Card style={{ marginTop: space.md, gap: 8 }}>
            <Txt>1. Your full name</Txt>
            <Txt>2. Your occupation</Txt>
            <Txt>3. Your home address</Txt>
            {minor ? <Txt>• That you are their parent or guardian and you consent to them working on Sleek</Txt> : null}
            <Txt>
              4. <Txt v="bodyStrong">{g.question}</Txt>
            </Txt>
          </Card>
          <Spacer />
          <Recorder onDone={(uri, sec) => setVideo({ uri, sec })} onReset={() => setVideo(null)} done={video} />
          <Spacer />
          <Txt v="small" muted style={{ marginBottom: space.sm }}>
            Type the same answers too, so the reviewer can check them against the video.
          </Txt>
          <Field
            label="Your full name"
            value={statedName}
            onChangeText={(t) => {
              setStatedName(t);
              setFieldErr((e) => ({ ...e, name: undefined }));
            }}
            autoCapitalize="words"
            placeholder="First name and surname"
            error={fieldErr.name}
          />
          <Field
            label="Your occupation"
            value={statedOccupation}
            onChangeText={(t) => {
              setStatedOccupation(t);
              setFieldErr((e) => ({ ...e, occupation: undefined }));
            }}
            placeholder="e.g. Head teacher"
            error={fieldErr.occupation}
          />
          <Field
            label="Your home address"
            value={statedAddress}
            onChangeText={(t) => {
              setStatedAddress(t);
              setFieldErr((e) => ({ ...e, address: undefined }));
            }}
            placeholder="e.g. 12 Allen Avenue, Ikeja, Lagos"
            autoCapitalize="words"
            error={fieldErr.address}
          />
          <Field
            label={`Your answer: ${g.question}`}
            value={answer}
            onChangeText={(t) => {
              setAnswer(t);
              setFieldErr((e) => ({ ...e, answer: undefined }));
            }}
            multiline
            error={fieldErr.answer}
          />
          {minor ? (
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: consent }} onPress={() => setConsent(!consent)} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', marginBottom: space.md }}>
              <Icon name={consent ? 'checkbox' : 'square-outline'} size={22} color={consent ? c.primary : c.textMuted} />
              <Txt v="small" style={{ flex: 1 }}>
                I am {owner.name.split(' ')[0]}’s parent or legal guardian. I consent to them offering services on Sleek under the rules for under-18s, and I will supervise their work and their earnings.
              </Txt>
            </Pressable>
          ) : null}
          {error ? (
            <Txt v="small" color={c.danger}>
              {error}
            </Txt>
          ) : null}
          <Button
            title="Next: your ID"
            onPress={() => {
              if (!video) return setError('Record the short video first.');
              if (minor && !consent) return setError('As their parent or guardian, tick the consent box first.');
              const f = guarantorFieldProblems({ statedName, statedOccupation, statedAddress, answer });
              setFieldErr(f);
              if (Object.keys(f).length) return setError('Check the boxes marked in red.');
              setError(null);
              setIdForm((f) => ({ ...f, name: statedName }));
              setStep(2);
            }}
          />
        </>
      ) : (
        <>
          <Txt v="h2">Your ID</Txt>
          <Txt muted style={{ marginTop: 6, marginBottom: space.md }}>
            Any accepted ID: NIN, international passport, driver’s licence or voter’s card. The name must match the name you said.
          </Txt>
          <IdForm value={idForm} onChange={setIdForm} error={error} />
          <Spacer />
          <Button title="Send to Sleek" icon="send" loading={busy} onPress={send} />
          <Button variant="ghost" title="Back" onPress={() => setStep(1)} />
        </>
      )}
      <Spacer />
      <Button small variant="ghost" title="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </>,
  );
}

/** Front-camera recording, 10 seconds to 3 minutes. No uploads from the gallery. */
function Recorder({ onDone, onReset, done }: { onDone: (uri: string, sec: number) => void; onReset: () => void; done: { uri: string; sec: number } | null }) {
  const { c } = useTheme();
  const [cam, requestCam] = useCameraPermissions();
  const [mic, requestMic] = useMicrophonePermissions();
  const ref = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [sec, setSec] = useState(0);
  const started = useRef(0);
  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setSec(Math.floor((Date.now() - started.current) / 1000)), 500);
    return () => clearInterval(id);
  }, [recording]);
  const start = async () => {
    if (!ref.current || !ready) return;
    setRecording(true);
    started.current = Date.now();
    setSec(0);
    try {
      const v = await ref.current.recordAsync({ maxDuration: GUARANTOR_VIDEO_MAX_SEC });
      if (v?.uri) onDone(v.uri, Math.round((Date.now() - started.current) / 1000));
    } finally {
      setRecording(false);
    }
  };
  if (done) {
    return (
      <Banner tone="success" icon="videocam" title="Video recorded" body={`${done.sec} seconds. You can record again if you made a mistake.`} action="Record again" onAction={onReset} />
    );
  }
  return (
    <View style={{ height: 320, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#0B1526' }}>
      {cam?.granted && mic?.granted ? (
        <>
          <CameraView ref={ref} style={{ flex: 1 }} facing="front" mode="video" onCameraReady={() => setReady(true)} />
          <View style={{ position: 'absolute', bottom: space.md, left: 0, right: 0, alignItems: 'center', gap: 6 }}>
            {recording ? <Txt color="#fff">{sec}s (at least {GUARANTOR_VIDEO_MIN_SEC}s)</Txt> : null}
            <Button full={false} title={recording ? 'Stop' : 'Start recording'} icon={recording ? 'stop' : 'radio-button-on'} onPress={recording ? () => ref.current?.stopRecording() : start} />
          </View>
        </>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.lg, gap: space.sm }}>
          <Icon name="videocam-outline" size={40} color="#7CC4F4" />
          <Txt color="#fff" center>
            Allow the camera and microphone to record the video. It can only be recorded live.
          </Txt>
          <Button full={false} title="Allow camera & microphone" onPress={async () => { await requestCam(); await requestMic(); }} />
          {DEMO_CAPTURE ? <Button full={false} variant="ghost" title="Use a demo recording (preview only)" onPress={() => onDone(`demo-guarantor-${Date.now()}`, 24)} /> : null}
        </View>
      )}
      <View pointerEvents="none" style={{ position: 'absolute', top: space.sm, left: space.sm, backgroundColor: c.primary, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
        <Txt v="tiny" color={c.primaryText}>
          Live only
        </Txt>
      </View>
    </View>
  );
}
