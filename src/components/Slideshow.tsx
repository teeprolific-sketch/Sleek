/**
 * Home-screen slideshow: photos and artisans' skill videos, one after another.
 * A slide with a `video` URL plays it (muted, looping); a slide without one
 * shows its photo with a slow pan-and-zoom. Auto-advances; tap a slide to open
 * it, tap the dots to jump.
 */
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import type { Slide } from '../data/showcase';
import { radius, space } from '../theme';
import { Gradient, KenBurns } from './kit';
import { Icon, Row, Txt } from './ui';

const SLIDE_MS = 5200;

function SlideVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.muted = true;
    p.loop = true;
    p.play();
  });
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />;
}

export function Slideshow({ slides, height = 230 }: { slides: Slide[]; height?: number }) {
  const [i, setI] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;
  const progress = useRef(new Animated.Value(0)).current;

  const go = (n: number) => {
    Animated.timing(fade, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => {
      setI(n % slides.length);
      Animated.timing(fade, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    });
  };

  useEffect(() => {
    progress.setValue(0);
    const anim = Animated.timing(progress, { toValue: 1, duration: SLIDE_MS, easing: Easing.linear, useNativeDriver: false });
    anim.start(({ finished }) => finished && go(i + 1));
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  const s = slides[i];
  const open = () => router.push(s.to as never);
  return (
    <View style={{ height, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: '#05122D' }}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        {s.video ? <SlideVideo uri={s.video} /> : <KenBurns key={s.id} k={s.photo} icon={s.icon} tint={s.tint} style={StyleSheet.absoluteFill} />}
      </Animated.View>
      <Gradient colors={['rgba(5,18,45,0.25)', 'rgba(5,18,45,0)', 'rgba(5,18,45,0.85)']} angle={180} stops={[0, 0.35, 1]} />
      <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={s.title} style={StyleSheet.absoluteFill}>
        {s.kind === 'video' ? (
          <View style={{ position: 'absolute', top: 12, left: 12, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(5,18,45,0.55)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 }}>
            <Icon name="play" size={11} color="#FFFFFF" />
            <Txt v="tiny" color="#FFFFFF">
              SKILL VIDEO
            </Txt>
          </View>
        ) : s.badge ? (
          <View style={{ position: 'absolute', top: 12, left: 12, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 }}>
            <Txt v="tiny" color="#0B3D91">
              {s.badge}
            </Txt>
          </View>
        ) : null}
        <Animated.View style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg + 10, opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
          <Txt v="h2" color="#FFFFFF" numberOfLines={1}>
            {s.title}
          </Txt>
          <Row gap={6} style={{ marginTop: 2 }}>
            {s.kind === 'video' ? <Icon name="shield-checkmark" size={13} color="#7DD3FC" /> : null}
            <Txt v="small" color="rgba(255,255,255,0.85)" numberOfLines={1} style={{ flex: 1 }}>
              {s.subtitle}
            </Txt>
          </Row>
        </Animated.View>
      </Pressable>
      <Row gap={5} style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: 12 }}>
        {slides.map((x, k) => (
          <Pressable key={x.id} onPress={() => go(k)} hitSlop={6} accessibilityLabel={`Slide ${k + 1}`} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' }}>
            {k < i ? <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} /> : k === i ? <Animated.View style={{ height: 3, backgroundColor: '#FFFFFF', width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} /> : null}
          </Pressable>
        ))}
      </Row>
    </View>
  );
}
