import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { showMessage } from '../../components/domain';
import { Select } from '../../components/Select';
import { Banner, Button, Card, Field, Icon, Row, Screen, Section, Txt } from '../../components/ui';
import { CATEGORY_GROUPS, categoryName } from '../../data/categories';
import { findTrades } from '../../domain/tradeSearch';
import type { CapturedMedia } from '../../domain/types';
import { MAX_SKILL_PHOTOS, MIN_SKILL_PHOTOS } from '../../domain/verification';
import { useMyArtisan, useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { requestCapture } from '../../utils/captureBus';

/**
 * "Other": the artisan's trade isn't on Sleek's list. They name it, say what they
 * do, add photos of themselves at work and any certificate. Sleek reviews it in
 * the admin console, can edit it, and approves it: then the trade goes live.
 */
export default function OtherTrade() {
  const { c } = useTheme();
  const { workerId } = useLocalSearchParams<{ workerId?: string }>();
  const me = useMyArtisan();
  const propose = useStore((s) => s.proposeTrade);
  const logCapture = useStore((s) => s.logCapture);
  const worker = me?.workers.find((w) => w.id === workerId);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [group, setGroup] = useState('');
  const [shots, setShots] = useState<string[]>([]);
  const [cert, setCert] = useState<CapturedMedia | undefined>();
  const [busy, setBusy] = useState(false);
  // Maybe it's already on Sleek under another name.
  const similar = useMemo(() => (name.trim().length >= 3 || desc.trim().length >= 6 ? findTrades(`${name} ${desc}`, 3).filter((m) => m.score >= 8) : []), [name, desc]);

  const send = async () => {
    setBusy(true);
    const r = await propose({ name, description: desc, group, uris: shots, certificate: cert, workerId });
    setBusy(false);
    if (!r.ok) return showMessage('Not sent', r.error);
    showMessage('Sent to Sleek', 'Sleek checks your trade, photos and any certificate, usually within 48 hours. Once approved, it goes live and you can take jobs for it.');
    router.replace({ pathname: '/verify', params: workerId ? { workerId } : {} });
  };
  const ready = name.trim().length >= 3 && desc.trim().length >= 15 && !!group && shots.length >= MIN_SKILL_PHOTOS;

  return (
    <Screen
      title="Add your trade"
      subtitle={worker ? `For ${worker.name}` : 'Not on the list? Tell us'}
      footer={<Button title={shots.length < MIN_SKILL_PHOTOS ? `Add ${MIN_SKILL_PHOTOS - shots.length} more photo${MIN_SKILL_PHOTOS - shots.length === 1 ? '' : 's'}` : 'Send to Sleek for review'} icon="send" disabled={!ready} loading={busy} onPress={send} />}
    >
      <Field label="Your trade" placeholder="e.g. Kitchen Exhaust Hood Installer" value={name} onChangeText={setName} maxLength={40} />
      <Field label="What you do" placeholder="e.g. I install and clean kitchen hoods and chimney extractors in homes and restaurants." value={desc} onChangeText={setDesc} multiline maxLength={200} />
      <Select label="Closest group" placeholder="Choose a group" title="Closest group" options={CATEGORY_GROUPS} value={group} onChange={setGroup} />

      {similar.length ? (
        <Card tone="soft" style={{ marginTop: space.sm }}>
          <Txt v="small" muted>
            Is it one of these? If so, choose it and you’ll be verified faster:
          </Txt>
          {similar.map((m) => (
            <Pressable key={m.categoryId} onPress={() => router.replace({ pathname: '/verify/skill', params: { categoryId: m.categoryId, ...(workerId ? { workerId } : {}) } })} accessibilityRole="button" style={{ paddingVertical: 6 }}>
              <Row gap={6}>
                <Icon name="arrow-forward-circle-outline" size={18} color={c.primary} />
                <Txt v="small" color={c.primary} style={{ fontWeight: '600' }}>
                  {categoryName(m.categoryId)}
                </Txt>
              </Row>
            </Pressable>
          ))}
        </Card>
      ) : null}

      <Section title={`Photos of ${worker ? worker.name : 'you'} at work (${shots.length}/${MAX_SKILL_PHOTOS})`}>
        <Txt v="small" muted style={{ marginBottom: space.sm }}>
          {MIN_SKILL_PHOTOS}–{MAX_SKILL_PHOTOS} photos, taken now in the Sleek camera, face visible.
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
            <Pressable onPress={() => requestCapture('skill_proof', (uri) => setShots((s) => [...s, uri].slice(0, MAX_SKILL_PHOTOS)))} accessibilityRole="button" accessibilityLabel="Take a photo" style={{ width: '31.5%', aspectRatio: 0.8, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.primary, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              <Icon name="camera" size={26} color={c.primary} />
              <Txt v="tiny" color={c.primary}>
                Take photo
              </Txt>
            </Pressable>
          ) : null}
        </View>
      </Section>

      <Section title="Certificate or accreditation">
        {cert ? (
          <Row gap={space.md}>
            <Image source={{ uri: cert.uri }} style={{ width: 90, height: 64, borderRadius: radius.sm }} />
            <Txt v="small" muted style={{ flex: 1 }}>
              Added. Sleek checks it with your photos.
            </Txt>
          </Row>
        ) : (
          <Txt v="small" muted>
            Optional, but it helps: a certificate, licence, trade-association card or training letter.
          </Txt>
        )}
        <Button small variant="secondary" icon="document-text-outline" title={cert ? 'Retake' : 'Photograph it'} style={{ marginTop: space.sm }} onPress={() => requestCapture('certificate', (uri) => setCert(logCapture('certificate', uri)))} />
      </Section>

      <View style={{ marginTop: space.lg }}>
        <Banner tone="primary" icon="shield-checkmark-outline" body="Sleek reviews every new trade and may tidy its name or description. Once approved, it goes live on Sleek and you’re verified for it." />
      </View>
    </Screen>
  );
}
