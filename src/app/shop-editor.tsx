import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { showMessage } from '../components/domain';
import { Select } from '../components/Select';
import { MediaTile, ShopAvatar, ShopCover, WorkSlideshow, WorkViewer } from '../components/shop';
import { Banner, Button, Card, Field, Row, Screen, Section, Txt } from '../components/ui';
import { categoryName } from '../data/categories';
import { MAX_PORTFOLIO, MAX_PORTFOLIO_VIDEO_SEC, SHOP_THEMES, shopTheme, THEME_KEYS } from '../data/shop';
import type { PortfolioItem } from '../domain/types';
import { useMyArtisan, useStore } from '../store';
import { radius, space, useTheme } from '../theme';
import { requestCapture, requestVideoCapture } from '../utils/captureBus';

type Pending = { kind: 'photo' | 'video'; uri: string; durationSec?: number; fromJobId?: string };

/** The artisan's shop window: photo, cover, colours, tagline and their work (photos and videos). */
export default function ShopEditor() {
  const { c } = useTheme();
  const me = useMyArtisan();
  const updateShop = useStore((s) => s.updateShop);
  const addItem = useStore((s) => s.addPortfolioItem);
  const removeItem = useStore((s) => s.removePortfolioItem);
  const moveFirst = useStore((s) => s.movePortfolioItemFirst);
  const addProofToShop = useStore((s) => s.addProofToShop);
  const allJobs = useStore((s) => s.jobs);
  const [tagline, setTagline] = useState(me?.shop?.tagline ?? '');
  const [pending, setPending] = useState<Pending | null>(null);
  const [caption, setCaption] = useState('');
  const [trade, setTrade] = useState('');
  const [viewing, setViewing] = useState<number | null>(null);
  const trades = useMemo(() => (me ? [...new Set([...me.skills, ...me.workers.flatMap((w) => w.skills)].filter((k) => k.status === 'approved').map((k) => k.categoryId))] : []), [me]);
  // Proof-of-work photos from completed Sleek jobs that aren't on the page yet.
  const fromJobs = useMemo(() => {
    if (!me) return [];
    const used = new Set((me.shop?.portfolio ?? []).map((p) => p.uri));
    return allJobs
      .filter((j) => j.artisanId === me.id && !['cancelled', 'disputed'].includes(j.status) && j.proof?.photos.length)
      .flatMap((j) => j.proof!.photos.filter((ph) => !used.has(ph.uri)).map((ph) => ({ job: j, photo: ph })))
      .slice(0, 12);
  }, [allJobs, me]);
  if (!me) return null;
  const theme = shopTheme(me);
  const items = me.shop?.portfolio ?? [];
  const full = items.length >= MAX_PORTFOLIO;

  const capturePhoto = () => requestCapture('portfolio', (uri) => setPending({ kind: 'photo', uri }));
  const captureVideo = () => requestVideoCapture((uri, durationSec) => setPending({ kind: 'video', uri, durationSec }), MAX_PORTFOLIO_VIDEO_SEC);
  const addPending = () => {
    if (!pending) return;
    const r = addItem({ ...pending, caption: caption || (trade ? `${categoryName(trade)} work` : ''), categoryId: trade || trades[0] });
    if (!r.ok) return showMessage('Not added', r.error);
    setPending(null);
    setCaption('');
  };

  return (
    <Screen title="My shop page" subtitle="How customers see you" padded={false} footer={<Button title="See my shop page" icon="eye-outline" onPress={() => router.push({ pathname: '/artisan/[id]', params: { id: me.id } })} />}>
      <ShopCover artisan={me} height={150} />
      <View style={{ paddingHorizontal: space.lg }}>
        <View style={{ marginTop: -46, flexDirection: 'row', alignItems: 'flex-end', gap: space.md }}>
          <ShopAvatar artisan={me} size={92} />
          <View style={{ flex: 1, paddingBottom: 4 }}>
            <Txt v="h3">{me.businessName ?? me.name}</Txt>
            {me.shop?.tagline ? (
              <Txt v="small" color={theme.to} style={{ fontWeight: '600' }}>
                {me.shop.tagline}
              </Txt>
            ) : null}
          </View>
        </View>

        <Section title="Photos">
          <Row gap={space.sm} wrap>
            <Button small full={false} variant="secondary" icon="person-circle-outline" title={me.shop?.photoUri ? 'Retake profile photo' : 'Take profile photo'} onPress={() => requestCapture('profile_photo', (uri) => { const r = updateShop({ photoUri: uri }); if (!r.ok) showMessage('Not saved', r.error); })} />
            <Button small full={false} variant="secondary" icon="image-outline" title={me.shop?.coverUri ? 'Retake cover picture' : 'Take cover picture'} onPress={() => requestCapture('cover_photo', (uri) => { const r = updateShop({ coverUri: uri }); if (!r.ok) showMessage('Not saved', r.error); })} />
            {me.shop?.coverUri ? <Button small full={false} variant="ghost" title="Use my colours instead" onPress={() => updateShop({ coverUri: undefined })} /> : null}
          </Row>
          <Txt v="tiny" muted style={{ marginTop: 6 }}>
            Photos are taken live in the app and checked automatically for phone numbers and contact details.
          </Txt>
        </Section>

        <Section title="Colours">
          <Select label="Theme" title="Choose your colours" options={THEME_KEYS.map((k) => ({ value: k, label: SHOP_THEMES[k].label }))} value={theme.key} onChange={(k) => updateShop({ theme: k })} hint="Used for your cover (when you don’t have a cover picture), your profile circle and highlights on your page." />
          <Row gap={6} wrap>
            {THEME_KEYS.map((k) => (
              <View key={k} accessibilityLabel={SHOP_THEMES[k].label} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: SHOP_THEMES[k].to, borderWidth: k === theme.key ? 3 : 0, borderColor: c.text }} />
            ))}
          </Row>
        </Section>

        <Section title="Tagline">
          <Field value={tagline} onChangeText={setTagline} placeholder="e.g. Neat tiling, on time, fair price" maxLength={90} hint={`${tagline.length}/90 · shown under your name`} />
          <Button small full={false} variant="ghost" title="Save tagline" onPress={() => { const r = updateShop({ tagline }); showMessage(r.ok ? 'Saved' : 'Not saved', r.ok ? 'Your tagline is on your page.' : r.error); }} />
        </Section>

        <Section title={`Your work (${items.length}/${MAX_PORTFOLIO})`}>
          {items.length ? <WorkSlideshow artisan={me} onOpen={setViewing} /> : <Banner tone="info" icon="images-outline" body="Add photos and short videos of jobs you’re proud of. Customers see them as a slideshow at the top of your page." />}
          <WorkViewer artisan={me} start={viewing} onClose={() => setViewing(null)} />

          {pending ? (
            <Card style={{ marginTop: space.md, gap: space.sm }}>
              <Txt v="bodyStrong">New {pending.kind === 'video' ? `video (${pending.durationSec}s)` : 'photo'}</Txt>
              <MediaTile item={{ id: 'pending', kind: pending.kind, uri: pending.uri, caption: caption || 'Your caption', at: '' } as PortfolioItem} theme={theme.key} width={260} height={160} rounded={radius.md} />
              <Field label="Caption" value={caption} onChangeText={setCaption} placeholder="e.g. Kitchen tiling in Lekki" maxLength={80} />
              {trades.length ? <Select label="Trade" options={trades.map((t) => ({ value: t, label: categoryName(t) }))} value={trade || trades[0]} onChange={setTrade} /> : null}
              <Row gap={space.sm}>
                <Button full={false} style={{ flex: 1 }} variant="ghost" title="Discard" onPress={() => setPending(null)} />
                <Button full={false} style={{ flex: 1 }} title="Add to my page" icon="add" onPress={addPending} />
              </Row>
            </Card>
          ) : (
            <Row gap={space.sm} style={{ marginTop: space.md }}>
              <Button full={false} style={{ flex: 1 }} variant="secondary" icon="camera-outline" title="Add a photo" disabled={full} onPress={capturePhoto} />
              <Button full={false} style={{ flex: 1 }} variant="secondary" icon="videocam-outline" title="Add a video" disabled={full} onPress={captureVideo} />
            </Row>
          )}

          {items.map((it, i) => (
            <Row key={it.id} gap={space.md} style={{ marginTop: space.md }}>
              <MediaTile item={it} theme={theme.key} width={84} height={60} rounded={radius.sm} compact onPress={() => setViewing(i)} />
              <View style={{ flex: 1 }}>
                <Txt v="small" style={{ fontWeight: '600' }} numberOfLines={1}>
                  {it.caption}
                </Txt>
                <Txt v="tiny" muted>
                  {it.kind === 'video' ? `Video · ${it.durationSec ?? '?'}s` : 'Photo'}
                  {it.categoryId ? ` · ${categoryName(it.categoryId)}` : ''}
                  {it.fromJobId ? ' · Sleek job' : ''}
                </Txt>
              </View>
              {i > 0 ? <Button small full={false} variant="ghost" title="Show first" onPress={() => moveFirst(it.id)} /> : null}
              <Button small full={false} variant="ghost" title="Remove" onPress={() => removeItem(it.id)} />
            </Row>
          ))}
        </Section>

        {fromJobs.length ? (
          <Section title="From your Sleek jobs">
            <Txt v="small" muted style={{ marginBottom: space.sm }}>
              Your proof-of-work photos. Tap one to add it with a caption, or add all of a job’s photos at once. They show a “Sleek job” badge, so customers know the work is real. Leave out faces, house numbers and anything that shows where the customer lives.
            </Txt>
            {[...new Map(fromJobs.map((x) => [x.job.id, x.job])).values()].map((j) => (
              <Row key={j.id} gap={space.sm} style={{ marginBottom: space.sm }}>
                <Txt v="small" style={{ flex: 1 }} numberOfLines={1}>
                  {j.title}
                </Txt>
                <Button small full={false} variant="ghost" icon="add" title="Add all" onPress={() => { const r = addProofToShop(j.id); showMessage(r.ok ? 'Added' : 'Not added', r.ok ? `${r.value} photo${r.value === 1 ? '' : 's'} added to your page.` : r.error); }} />
              </Row>
            ))}
            <Row gap={space.sm} wrap>
              {fromJobs.map(({ job, photo }) => (
                <MediaTile key={photo.id} item={{ id: photo.id, kind: 'photo', uri: photo.uri, caption: job.title, at: photo.capturedAt }} theme={theme.key} width={100} height={72} rounded={radius.sm} compact onPress={() => { setPending({ kind: 'photo', uri: photo.uri, fromJobId: job.id }); setCaption(job.title); setTrade(job.categoryId); }} />
              ))}
            </Row>
          </Section>
        ) : null}
      </View>
    </Screen>
  );
}
