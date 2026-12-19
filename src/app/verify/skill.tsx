import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { FadeIn, Photo, TintIcon } from '../../components/kit';
import { showMessage } from '../../components/domain';
import { Button, Icon, Row, Screen, Txt } from '../../components/ui';
import { category } from '../../data/categories';
import { MAX_SKILL_PHOTOS, MIN_SKILL_PHOTOS } from '../../domain/verification';
import { useMyArtisan, useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { requestCapture } from '../../utils/captureBus';

const RULES = [
  { icon: 'happy-outline', text: 'Your face in every photo' },
  { icon: 'construct-outline', text: 'You, doing the work' },
  { icon: 'camera-outline', text: 'Taken now, in the Sleek camera' },
];

/** Proof of work for ONE skill: 3–6 photos of the artisan themselves doing the work. No gallery uploads. */
export default function SkillProof() {
  const { c } = useTheme();
  const { categoryId, workerId } = useLocalSearchParams<{ categoryId: string; workerId?: string }>();
  const cat = category(categoryId);
  const me = useMyArtisan();
  const submit = useStore((s) => s.submitSkillPhotos);
  const [shots, setShots] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const worker = me?.workers.find((w) => w.id === workerId);

  const take = () => requestCapture('skill_proof', (uri) => setShots((s) => [...s, uri].slice(0, MAX_SKILL_PHOTOS)));
  const send = async () => {
    setBusy(true);
    const r = await submit({ categoryId, uris: shots, workerId });
    setBusy(false);
    if (!r.ok) {
      showMessage('Photos not accepted', r.error);
      return;
    }
    showMessage('Sent for review', `The Sleek team reviews your ${cat.name} photos within 24 hours.`);
    router.replace({ pathname: '/verify', params: workerId ? { workerId } : {} });
  };

  return (
    <Screen
      title={`${cat.name} · proof of work`}
      subtitle={worker ? `For ${worker.name}` : undefined}
      footer={<Button title={shots.length < MIN_SKILL_PHOTOS ? `Add ${MIN_SKILL_PHOTOS - shots.length} more photo${MIN_SKILL_PHOTOS - shots.length === 1 ? '' : 's'}` : 'Submit for review'} icon="cloud-upload-outline" disabled={shots.length < MIN_SKILL_PHOTOS} loading={busy} onPress={send} />}
    >
      <FadeIn>
        <Txt v="h2">Show you at work</Txt>
        <Txt muted style={{ marginTop: 4 }}>
          {MIN_SKILL_PHOTOS}–{MAX_SKILL_PHOTOS} photos. Not random pictures: it must be you.
        </Txt>
      </FadeIn>

      <Row gap={space.sm} style={{ marginTop: space.lg }}>
        {['proof.example1', 'proof.example2', 'proof.example3'].map((k, i) => (
          <FadeIn key={k} delay={80 + i * 60} style={{ flex: 1 }}>
            <View style={{ borderRadius: radius.md, overflow: 'hidden' }}>
              <Photo k={k} icon="person-outline" tint={i === 2 ? 'coral' : 'green'} style={{ height: 96 }} iconSize={26} />
              <View style={{ position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: i === 2 ? '#E0532F' : '#16A34A', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={i === 2 ? 'close' : 'checkmark'} size={14} color="#FFFFFF" />
              </View>
            </View>
            <Txt v="tiny" muted center style={{ marginTop: 4 }}>
              {i === 2 ? 'No face' : 'Good'}
            </Txt>
          </FadeIn>
        ))}
      </Row>

      <View style={{ marginTop: space.lg, gap: space.sm }}>
        {RULES.map((r) => (
          <Row key={r.text} gap={space.md}>
            <TintIcon name={r.icon} tint="sky" size={34} />
            <Txt>{r.text}</Txt>
          </Row>
        ))}
      </View>

      <Txt v="h3" style={{ marginTop: space.xl, marginBottom: space.md }}>
        Your photos ({shots.length}/{MAX_SKILL_PHOTOS})
      </Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {shots.map((uri, i) => (
          <View key={uri + i} style={{ width: '31.5%', aspectRatio: 0.8, borderRadius: radius.md, overflow: 'hidden', backgroundColor: c.surfaceAlt }}>
            <Image source={{ uri }} style={{ flex: 1 }} resizeMode="cover" />
            <Pressable onPress={() => setShots((s) => s.filter((_, j) => j !== i))} accessibilityLabel="Remove photo" hitSlop={8} style={{ position: 'absolute', top: 6, right: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close" size={14} color="#FFFFFF" />
            </Pressable>
          </View>
        ))}
        {shots.length < MAX_SKILL_PHOTOS ? (
          <Pressable onPress={take} accessibilityRole="button" accessibilityLabel="Take a photo" style={{ width: '31.5%', aspectRatio: 0.8, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.primary, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <Icon name="camera" size={26} color={c.primary} />
            <Txt v="tiny" color={c.primary}>
              Take photo
            </Txt>
          </Pressable>
        ) : null}
      </View>
      {cat.risk === 'high' ? (
        <Txt v="small" muted style={{ marginTop: space.lg }}>
          {cat.name} is a high-risk trade: the Sleek team may also ask for your certificate.
        </Txt>
      ) : null}
    </Screen>
  );
}
