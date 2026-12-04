import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Image, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { mediaSrc, shopTheme } from '../data/shop';
import type { Artisan, PortfolioItem, ShopTheme } from '../domain/types';
import { radius, space } from '../theme';
import { initials } from '../utils/format';
import { Icon, Txt } from './ui';

type ShopOwner = Pick<Artisan, 'id' | 'name' | 'businessName' | 'shop'>;

const clock = (sec?: number) => (sec ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : '');

/** Theme gradient with soft circles: the default cover when no cover photo is set. */
export function ThemeGradient({ theme, width, height, seed = 0 }: { theme: ShopTheme; width: number; height: number; seed?: number }) {
  const t = shopTheme({ id: '', shop: { theme, portfolio: [] } });
  const id = `g${theme}${seed}`;
  return (
    <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={t.from} />
          <Stop offset="1" stopColor={t.to} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width={width} height={height} fill={`url(#${id})`} />
      <Circle cx={width * (0.85 - (seed % 3) * 0.1)} cy={height * 0.15} r={height * 0.55} fill="#fff" opacity={0.12} />
      <Circle cx={width * 0.1} cy={height * 1.05} r={height * 0.5} fill="#fff" opacity={0.1} />
      <Circle cx={width * 0.55} cy={height * 0.9} r={height * 0.18} fill="#fff" opacity={0.14} />
    </Svg>
  );
}

/** Cover picture, or the artisan's theme colours when they haven't added one. */
export function ShopCover({ artisan, height = 170, children }: { artisan: ShopOwner; height?: number; children?: React.ReactNode }) {
  const [w, setW] = useState(0);
  const t = shopTheme(artisan);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height, overflow: 'hidden', backgroundColor: t.to }}>
      {artisan.shop?.coverUri ? (
        <Image source={{ uri: artisan.shop.coverUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityLabel="Cover picture" />
      ) : w ? (
        <ThemeGradient theme={t.key} width={w} height={height} seed={artisan.id.length} />
      ) : null}
      {children}
    </View>
  );
}

/** Profile photo, or initials on the theme colour. */
export function ShopAvatar({ artisan, size = 88, ring = true }: { artisan: ShopOwner; size?: number; ring?: boolean }) {
  const t = shopTheme(artisan);
  const name = artisan.businessName ?? artisan.name;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: ring ? 4 : 0, borderColor: '#fff', backgroundColor: t.to, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {artisan.shop?.photoUri ? (
        <Image source={{ uri: artisan.shop.photoUri }} style={{ width: '100%', height: '100%' }} accessibilityLabel={`${name} profile photo`} />
      ) : (
        <Txt color="#fff" style={{ fontWeight: '800', fontSize: size * 0.36 }}>
          {initials(name)}
        </Txt>
      )}
    </View>
  );
}

/** One piece of work: a photo, or a video poster with a play button. */
export function MediaTile({ item, theme, width, height, rounded = 0, onPress, compact }: { item: PortfolioItem; theme: ShopTheme; width: number; height: number; rounded?: number; onPress?: () => void; compact?: boolean }) {
  const src = item.kind === 'photo' ? mediaSrc(item, theme) : null;
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : 'image'} accessibilityLabel={`${item.kind === 'video' ? 'Video' : 'Photo'}: ${item.caption}`} style={{ width, height, borderRadius: rounded, overflow: 'hidden', backgroundColor: '#0B1526' }}>
      {item.kind === 'photo' && src ? (
        <Image source={{ uri: src }} style={{ width, height }} resizeMode="cover" />
      ) : (
        <>
          <ThemeGradient theme={theme} width={width} height={height} seed={item.id.length} />
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: compact ? 30 : 58, height: compact ? 30 : 58, borderRadius: 40, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="play" size={compact ? 16 : 30} color="#fff" />
            </View>
          </View>
        </>
      )}
      {!compact ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.md, paddingVertical: 10, backgroundColor: 'rgba(4,18,43,0.55)', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {item.kind === 'video' ? <Icon name="videocam" size={16} color="#fff" /> : null}
          <Txt v="small" color="#fff" style={{ flex: 1, fontWeight: '600' }} numberOfLines={1}>
            {item.caption}
          </Txt>
          {item.fromJobId ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="shield-checkmark" size={13} color="#7DD3FC" />
              <Txt v="tiny" color="#BAE6FD">
                Sleek job
              </Txt>
            </View>
          ) : item.kind === 'video' ? (
            <Txt v="tiny" color="#BAE6FD">
              {clock(item.durationSec)}
            </Txt>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

/** The artisan's work as an auto-playing slideshow. Tap a slide to open it full screen. */
export function WorkSlideshow({ artisan, onOpen, height }: { artisan: ShopOwner; onOpen: (index: number) => void; height?: number }) {
  const items = artisan.shop?.portfolio ?? [];
  const theme = shopTheme(artisan).key;
  const [w, setW] = useState(0);
  const [index, setIndex] = useState(0);
  const list = useRef<FlatList<PortfolioItem>>(null);
  const paused = useRef(false);
  const h = height ?? Math.round(w * 0.62);
  useEffect(() => {
    if (items.length < 2 || !w) return;
    const id = setInterval(() => {
      if (paused.current) return;
      setIndex((i) => {
        const next = (i + 1) % items.length;
        list.current?.scrollToOffset({ offset: next * w, animated: true });
        return next;
      });
    }, 3800);
    return () => clearInterval(id);
  }, [items.length, w]);
  if (!items.length) return null;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w ? (
        <View style={{ borderRadius: radius.lg, overflow: 'hidden' }}>
          <FlatList
            ref={list}
            data={items}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(x) => x.id}
            onScrollBeginDrag={() => (paused.current = true)}
            onMomentumScrollEnd={(e) => {
              setIndex(Math.round(e.nativeEvent.contentOffset.x / w));
              setTimeout(() => (paused.current = false), 4000);
            }}
            getItemLayout={(_, i) => ({ length: w, offset: w * i, index: i })}
            renderItem={({ item, index: i }) => <MediaTile item={item} theme={theme} width={w} height={h} onPress={() => onOpen(i)} />}
          />
          <View style={{ position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Txt v="tiny" color="#fff">
              {index + 1} / {items.length}
            </Txt>
          </View>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 }}>
        {items.map((x, i) => (
          <View key={x.id} style={{ width: i === index ? 18 : 7, height: 7, borderRadius: 4, backgroundColor: i === index ? shopTheme(artisan).to : 'rgba(100,116,139,0.35)' }} />
        ))}
      </View>
    </View>
  );
}

function VideoPlayerView({ src, width, height }: { src: string; width: number; height: number }) {
  const player = useVideoPlayer(src, (p) => {
    p.loop = true;
    p.muted = true;
  });
  // Start as soon as the viewer opens (muted, so browsers allow it; unmute from the controls).
  useEffect(() => {
    const t = setTimeout(() => player.play(), 50);
    return () => clearTimeout(t);
  }, [player]);
  return <VideoView player={player} style={{ width, height }} contentFit="contain" nativeControls />;
}

/** Full-screen viewer: swipe through photos and videos; videos play. */
export function WorkViewer({ artisan, start, onClose }: { artisan: ShopOwner; start: number | null; onClose: () => void }) {
  const items = artisan.shop?.portfolio ?? [];
  const theme = shopTheme(artisan).key;
  const [w, setW] = useState(0);
  const [h, setH] = useState(0);
  const [index, setIndex] = useState(start ?? 0);
  useEffect(() => setIndex(start ?? 0), [start]);
  const onViewable = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    if (viewableItems[0]?.index != null) setIndex(viewableItems[0].index);
  }).current;
  const item = items[index];
  return (
    <Modal visible={start !== null} animationType="fade" onRequestClose={onClose} transparent={false}>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: space.md, gap: space.md }}>
          <Pressable onPress={onClose} accessibilityLabel="Close" hitSlop={10}>
            <Icon name="close" size={26} color="#fff" />
          </Pressable>
          <Txt v="bodyStrong" color="#fff" style={{ flex: 1 }} numberOfLines={1}>
            {artisan.businessName ?? artisan.name}
          </Txt>
          <Txt v="small" color="#9DB0CC">
            {index + 1} / {items.length}
          </Txt>
        </View>
        <View style={{ flex: 1 }} onLayout={(e) => (setW(e.nativeEvent.layout.width), setH(e.nativeEvent.layout.height))}>
          {w && h ? (
            <FlatList
              data={items}
              horizontal
              pagingEnabled
              initialScrollIndex={start ?? 0}
              getItemLayout={(_, i) => ({ length: w, offset: w * i, index: i })}
              keyExtractor={(x) => x.id}
              showsHorizontalScrollIndicator={false}
              onViewableItemsChanged={onViewable}
              viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
              renderItem={({ item: it, index: i }) => {
                const src = mediaSrc(it, theme);
                return (
                  <View style={{ width: w, height: h, alignItems: 'center', justifyContent: 'center' }}>
                    {it.kind === 'video' && i === index && src ? (
                      <VideoPlayerView src={src} width={w} height={h} />
                    ) : it.kind === 'photo' && src ? (
                      <Image source={{ uri: src }} style={{ width: w, height: h }} resizeMode="contain" />
                    ) : (
                      <MediaTile item={it} theme={theme} width={w} height={Math.round(w * 0.62)} />
                    )}
                  </View>
                );
              }}
            />
          ) : null}
        </View>
        {item ? (
          <View style={{ padding: space.lg, gap: 4 }}>
            <Txt color="#fff" v="bodyStrong">
              {item.caption}
            </Txt>
            <Txt v="small" color="#9DB0CC">
              {item.kind === 'video' ? `Video ${clock(item.durationSec)}` : 'Photo'}
              {item.fromJobId ? ' · from a completed Sleek job' : ' · taken in the Sleek app'}
            </Txt>
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

/** Up to 3 small work thumbnails for search cards. */
export function WorkStrip({ artisan, size = 64 }: { artisan: ShopOwner; size?: number }) {
  const items = (artisan.shop?.portfolio ?? []).slice(0, 3);
  if (!items.length) return null;
  const theme = shopTheme(artisan).key;
  return (
    <View style={{ flexDirection: 'row', gap: 6, marginTop: space.sm }}>
      {items.map((x) => (
        <MediaTile key={x.id} item={x} theme={theme} width={size * 1.4} height={size} rounded={radius.sm} compact />
      ))}
      {(artisan.shop?.portfolio.length ?? 0) > 3 ? (
        <View style={{ width: size * 0.9, height: size, borderRadius: radius.sm, backgroundColor: 'rgba(100,116,139,0.15)', alignItems: 'center', justifyContent: 'center' }}>
          <Txt v="small" muted>
            +{artisan.shop!.portfolio.length - 3}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}
