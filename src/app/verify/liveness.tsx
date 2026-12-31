import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { showMessage } from '../../components/domain';
import { Button, Icon, Row, Txt } from '../../components/ui';
import { pickChallenges, pickQuestions } from '../../domain/verification';
import { useStore } from '../../store';
import { brand, space } from '../../theme';
import { DEMO_CAPTURE } from '../../utils/demo';

/**
 * Live face check, then live random questions: a random sequence of movements,
 * then two random questions answered out loud on camera. Frames are captured at
 * each step with the front camera, then server-side liveness (and a face
 * match against the ID record photo once there is one). Works in the app and
 * on the web (browser camera). No recordings can pass, and no bots.
 */
export default function Liveness() {
  const { workerId } = useLocalSearchParams<{ workerId?: string }>();
  const [perm, requestPerm] = useCameraPermissions();
  const completeLiveness = useStore((s) => s.completeLiveness);
  const challenges = useMemo(() => {
    const seed = Date.now() % 9973;
    return [...pickChallenges(seed).map((x) => ({ ...x, kind: 'move' as const })), ...pickQuestions(seed).map((x) => ({ ...x, kind: 'question' as const }))];
  }, []);
  const cam = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(-1);
  const [frames, setFrames] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const capture = async () => {
    let uri: string | undefined;
    if (cam.current && ready) {
      const pic = await cam.current.takePictureAsync({ quality: 0.4, skipProcessing: true, shutterSound: false });
      uri = pic?.uri;
    } else if (DEMO_CAPTURE) {
      uri = `dev-frame-${Date.now()}`;
    }
    if (!uri) return;
    const next = [...frames, uri];
    setFrames(next);
    if (index + 1 < challenges.length) setIndex(index + 1);
    else finish(next);
  };

  const finish = async (all: string[]) => {
    setBusy(true);
    const r = await completeLiveness(all, challenges.map((c) => c.id), workerId);
    setBusy(false);
    if (!r.ok) {
      showMessage('Face check failed', r.error);
      setIndex(-1);
      setFrames([]);
      return;
    }
    // Customers go back to where they were (a booking, or Home).
    if (useStore.getState().session.role === 'customer') return router.canGoBack() ? router.back() : router.replace('/home');
    router.replace({ pathname: '/verify', params: workerId ? { workerId } : {} });
  };

  const camAvailable = perm?.granted;
  const current = index >= 0 ? challenges[index] : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
      <Row style={{ padding: space.lg, justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <Icon name="close" color="#fff" size={26} style={{ opacity: 0.9 }} />
        </Pressable>
        <Txt v="bodyStrong" color="#fff">
          {current?.kind === 'question' ? 'Live question' : 'Live face check'}
        </Txt>
        <Txt color="#9DB0CC">{index >= 0 ? `${index + 1}/${challenges.length}` : ''}</Txt>
      </Row>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 260, height: 340, borderRadius: 170, overflow: 'hidden', borderWidth: 4, borderColor: current?.kind === 'question' ? '#FBBF24' : current ? brand.sky : '#334155', backgroundColor: '#0B1526' }}>
          {camAvailable ? (
            <CameraView ref={cam} style={{ flex: 1 }} facing="front" mode="picture" onCameraReady={() => setReady(true)} />
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="scan-outline" size={64} color="#7CC4F4" />
            </View>
          )}
        </View>
        <View style={{ padding: space.xl, minHeight: 110 }}>
          <Txt v="h2" color="#fff" center>
            {busy ? 'Checking…' : current ? current.prompt : 'Position your face in the oval'}
          </Txt>
          <Txt color="#9DB0CC" center style={{ marginTop: 6 }}>
            {current ? (current.kind === 'question' ? 'Answer out loud, looking at the camera, then tap “Done”.' : 'Do the movement, then tap “Done”.') : 'A few random movements, then two quick questions you answer out loud. Good light, no cap or glasses.'}
          </Txt>
        </View>
      </View>
      <View style={{ padding: space.lg, gap: space.sm, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        {!camAvailable ? <Button title="Allow camera" onPress={requestPerm} /> : null}
        {camAvailable || DEMO_CAPTURE ? (
          index < 0 ? (
            <Button title="Start" icon="scan-outline" onPress={() => setIndex(0)} disabled={busy} />
          ) : (
            <Button title="Done" icon="checkmark" onPress={capture} loading={busy} />
          )
        ) : null}
        {!camAvailable && DEMO_CAPTURE ? (
          <Txt v="small" color="#9DB0CC" center>
            Preview mode: continuing without a camera uses simulated frames.
          </Txt>
        ) : null}
        <Button variant="ghost" title="Cancel" onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}
