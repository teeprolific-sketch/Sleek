import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Icon, Row, Txt } from '../components/ui';
import { space } from '../theme';
import { resolveVideoCapture } from '../utils/captureBus';
import { DEMO_CAPTURE } from '../utils/demo';

/** Live in-app video of work: for the shop page, or as proof of work (face showing). */
export default function CaptureVideo() {
  const { key, maxSec, proof } = useLocalSearchParams<{ key: string; maxSec?: string; proof?: string }>();
  const max = Number(maxSec) || 90;
  const [cam, requestCam] = useCameraPermissions();
  const [mic, requestMic] = useMicrophonePermissions();
  const ref = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [facing, setFacing] = useState<'front' | 'back'>('back');
  const [recording, setRecording] = useState(false);
  const [sec, setSec] = useState(0);
  const started = useRef(0);
  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setSec(Math.floor((Date.now() - started.current) / 1000)), 500);
    return () => clearInterval(id);
  }, [recording]);
  const done = (uri: string, s: number) => {
    resolveVideoCapture(key!, uri, s);
    router.back();
  };
  const start = async () => {
    if (!ref.current || !ready) return;
    setRecording(true);
    started.current = Date.now();
    setSec(0);
    try {
      const v = await ref.current.recordAsync({ maxDuration: max });
      if (v?.uri) done(v.uri, Math.max(1, Math.round((Date.now() - started.current) / 1000)));
    } finally {
      setRecording(false);
    }
  };
  const granted = cam?.granted && mic?.granted;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
      <Row style={{ padding: space.lg }} gap={space.md}>
        <Pressable onPress={() => router.back()} accessibilityLabel="Close" hitSlop={10}>
          <Icon name="close" size={26} color="#fff" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Txt v="bodyStrong" color="#fff">
            {proof ? 'Proof of your work' : 'Video of your work'}
          </Txt>
          <Txt v="small" color="#9DB0CC">
            {proof ? 'Your face must show. 30 seconds to 10 minutes of you doing the work.' : `Up to ${max} seconds. Live in the app only. No phone numbers or contact details in the shot.`}
          </Txt>
        </View>
        {granted ? (
          <Pressable onPress={() => setFacing(facing === 'back' ? 'front' : 'back')} accessibilityLabel="Flip camera" hitSlop={10}>
            <Icon name="camera-reverse-outline" size={26} color="#fff" />
          </Pressable>
        ) : null}
      </Row>
      <View style={{ flex: 1, marginHorizontal: space.md, borderRadius: 16, overflow: 'hidden', backgroundColor: '#0B1526' }}>
        {granted ? (
          <CameraView ref={ref} style={{ flex: 1 }} facing={facing} mode="video" onCameraReady={() => setReady(true)} />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md }}>
            <Icon name="videocam-outline" size={44} color="#7CC4F4" />
            <Txt color="#fff" center>
              Allow the camera and microphone to record a video of your work.
            </Txt>
            <Button title="Allow camera & microphone" onPress={async () => { await requestCam(); await requestMic(); }} />
            {DEMO_CAPTURE ? <Button variant="ghost" title="Use a demo clip (preview only)" onPress={() => done(`demo:video:${Date.now()}`, proof ? 45 : 6)} /> : null}
          </View>
        )}
      </View>
      <View style={{ padding: space.lg, alignItems: 'center', gap: space.sm }}>
        {granted ? (
          <>
            <Txt color="#fff">{recording ? `${sec}s / ${max}s` : 'Tap to record'}</Txt>
            <Pressable accessibilityRole="button" accessibilityLabel={recording ? 'Stop recording' : 'Start recording'} onPress={recording ? () => ref.current?.stopRecording() : start} disabled={!ready} style={{ width: 76, height: 76, borderRadius: 38, borderWidth: 5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: recording ? 28 : 54, height: recording ? 28 : 54, borderRadius: recording ? 6 : 27, backgroundColor: '#EF4444' }} />
            </Pressable>
          </>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
