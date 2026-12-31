import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Gradient, Photo } from '../components/kit';
import { Logo } from '../components/Logo';
import { Button, Icon, Row, Txt } from '../components/ui';
import { ONBOARDING } from '../data/showcase';
import { useStore } from '../store';
import { radius, space, useTheme } from '../theme';

/** Launch → four photo slides → create your account. */
export default function Onboarding() {
  const { c } = useTheme();
  const [i, setI] = useState(0);
  const done = useStore((s) => s.completeOnboarding);
  const fade = useRef(new Animated.Value(1)).current;
  const finish = () => {
    done();
    router.replace('/auth/sign-in');
  };
  const go = (n: number) => {
    Animated.timing(fade, { toValue: 0, duration: 160, useNativeDriver: true }).start(() => {
      setI(n);
      Animated.timing(fade, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    });
  };
  // Slides advance on their own every 4.5 seconds.
  useEffect(() => {
    if (i >= ONBOARDING.length - 1) return;
    const t = setTimeout(() => go(i + 1), 4500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);
  const s = ONBOARDING[i];
  const last = i === ONBOARDING.length - 1;
  return (
    <View style={{ flex: 1, backgroundColor: '#05122D' }}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, transform: [{ scale: fade.interpolate({ inputRange: [0, 1], outputRange: [1.04, 1] }) }] }]}>
        <Photo k={s.photo} icon={s.icon} tint={s.tint} focus={'focus' in s && s.focus ? s.focus : '50% 12%'} style={StyleSheet.absoluteFill} iconSize={96} />
      </Animated.View>
      <Gradient colors={['rgba(5,18,45,0.55)', 'rgba(5,18,45,0)', 'rgba(5,18,45,0.92)']} angle={180} stops={[0, 0.3, 0.75]} />
      <SafeAreaView style={{ flex: 1 }}>
        <Row style={{ justifyContent: 'space-between', padding: space.lg }}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 }}>
            <Logo height={22} />
          </View>
          <Pressable onPress={finish} hitSlop={10} accessibilityRole="button">
            <Txt color="#FFFFFF" style={{ fontWeight: '600' }}>
              Skip
            </Txt>
          </Pressable>
        </Row>
        <View style={{ flex: 1 }} />
        <Animated.View style={{ paddingHorizontal: space.xl, opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(14,165,233,0.9)', alignItems: 'center', justifyContent: 'center', marginBottom: space.md }}>
            <Icon name={s.icon} size={22} color="#FFFFFF" />
          </View>
          <Txt v="display" color="#FFFFFF">
            {s.title}
          </Txt>
          <Txt color="rgba(255,255,255,0.82)" style={{ marginTop: space.sm, maxWidth: 320 }}>
            {s.body}
          </Txt>
        </Animated.View>
        <Row gap={6} style={{ paddingHorizontal: space.xl, marginTop: space.xl }}>
          {ONBOARDING.map((_, k) => (
            <Pressable key={k} onPress={() => go(k)} hitSlop={6} accessibilityLabel={`Slide ${k + 1}`}>
              <View style={{ width: k === i ? 26 : 8, height: 8, borderRadius: 4, backgroundColor: k === i ? c.primary : 'rgba(255,255,255,0.35)' }} />
            </Pressable>
          ))}
        </Row>
        <View style={{ padding: space.lg, paddingBottom: space.xl }}>
          <Button title={last ? 'Get started' : 'Next'} icon={last ? 'arrow-forward' : undefined} onPress={() => (last ? finish() : go(i + 1))} />
        </View>
      </SafeAreaView>
    </View>
  );
}
