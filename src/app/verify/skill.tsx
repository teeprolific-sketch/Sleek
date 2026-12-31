import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import { FadeIn, TintIcon } from '../../components/kit';
import { showMessage } from '../../components/domain';
import { Button, Card, Icon, Row, Screen, Txt } from '../../components/ui';
import { category } from '../../data/categories';
import { MAX_SKILL_VIDEO_SEC, MIN_SKILL_VIDEO_SEC } from '../../domain/verification';
import { useMyArtisan, useStore } from '../../store';
import { space, useTheme } from '../../theme';
import { requestVideoCapture } from '../../utils/captureBus';
import { DEMO_CAPTURE } from '../../utils/demo';

const RULES = [
  { icon: 'happy-outline', text: 'Your face must show' },
  { icon: 'construct-outline', text: 'You, doing the work' },
  { icon: 'time-outline', text: `${MIN_SKILL_VIDEO_SEC} seconds to ${MAX_SKILL_VIDEO_SEC / 60} minutes` },
];

/** Length of a picked video on the web, where the picker may not report it. */
function webDuration(uri: string): Promise<number> {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => resolve(Number.isFinite(v.duration) ? v.duration : 0);
    v.onerror = () => resolve(0);
    v.src = uri;
  });
}

/**
 * Proof of work for ONE trade: a video recorded live in Sleek, or one posted
 * from the phone. Their face must show, or the Sleek team won't approve it.
 * No job can start before it is approved.
 */
export default function SkillProof() {
  const { c } = useTheme();
  const { categoryId, workerId } = useLocalSearchParams<{ categoryId: string; workerId?: string }>();
  const cat = category(categoryId);
  const me = useMyArtisan();
  const submit = useStore((s) => s.submitSkillVideo);
  const [busy, setBusy] = useState(false);
  const worker = me?.workers.find((w) => w.id === workerId);
  const who = worker ? worker.name.split(' ')[0] : 'you';

  const send = async (uri: string, durationSec: number, uploaded: boolean) => {
    setBusy(true);
    const r = await submit({ categoryId, uri, durationSec, workerId, uploaded });
    setBusy(false);
    if (!r.ok) return showMessage('Video not accepted', r.error);
    showMessage('Sent for review', `The Sleek team watches your ${cat.name} video within 24 hours. Once it’s approved, you can take your first job.`);
    router.replace({ pathname: '/verify', params: workerId ? { workerId } : {} });
  };
  const record = () => requestVideoCapture((uri, sec) => send(uri, sec, false), MAX_SKILL_VIDEO_SEC, true);
  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], allowsEditing: false, quality: 1 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    let sec = a.duration ? a.duration / 1000 : 0;
    if (!sec && Platform.OS === 'web') sec = await webDuration(a.uri);
    if (!sec && DEMO_CAPTURE) sec = 45;
    send(a.uri, Math.round(sec), true);
  };

  return (
    <Screen title={`${cat.name} · proof of work`} subtitle={worker ? `For ${worker.name}` : undefined}>
      <FadeIn>
        <Txt v="h2">Show {who} at work</Txt>
        <Txt muted style={{ marginTop: 4 }}>
          A video of {who} doing {cat.name.toLowerCase()} work. Record it live, or post one from your phone.
        </Txt>
      </FadeIn>

      <View style={{ marginTop: space.lg, gap: space.sm }}>
        {RULES.map((r) => (
          <Row key={r.text} gap={space.md}>
            <TintIcon name={r.icon} tint="sky" size={34} />
            <Txt>{r.text}</Txt>
          </Row>
        ))}
      </View>

      <View style={{ marginTop: space.xl, gap: space.md }}>
        <Button title="Record live" icon="videocam-outline" loading={busy} onPress={record} />
        <Button title="Post a video" variant="secondary" icon="cloud-upload-outline" disabled={busy} onPress={pick} />
      </View>

      <Card tone="soft" style={{ marginTop: space.xl }}>
        <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
          <Icon name="shield-checkmark-outline" color={c.primary} />
          <Txt v="small" muted style={{ flex: 1 }}>
            The Sleek team watches every video. If {worker ? 'their' : 'your'} face doesn’t show, or it isn’t {who} doing the work, it won’t be approved. No job can start until it is.
            {cat.risk === 'high' ? ` ${cat.name} is a high-risk trade: the team may also ask for a certificate.` : ''}
          </Txt>
        </Row>
      </Card>
    </Screen>
  );
}
