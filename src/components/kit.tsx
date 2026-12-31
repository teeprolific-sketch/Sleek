/**
 * The visual kit for the redesigned screens: brand gradients, photo tiles,
 * gentle motion and horizontal rails. Built on React Native's Animated and
 * react-native-svg only, so it runs the same on iOS, Android and the web.
 */
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { category } from '../data/categories';
import type { ServiceItem } from '../domain/types';
import { tradePhotoKey } from '../data/photos';
import { photoSource } from '../data/photoSource';
import { radius, space, useTheme, type TintName } from '../theme';
import { Icon, Row, Txt } from './ui';

let gid = 0;
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A linear gradient that fills its parent (put it first inside a View with overflow hidden). */
export function Gradient({ colors, angle = 135, style, stops }: { colors: string[]; angle?: number; style?: StyleProp<ViewStyle>; stops?: number[] }) {
  const id = useRef(`g${gid++}`).current;
  const rad = ((angle - 90) * Math.PI) / 180;
  const x = Math.cos(rad) / 2;
  const y = Math.sin(rad) / 2;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1={`${(0.5 - x) * 100}%`} y1={`${(0.5 - y) * 100}%`} x2={`${(0.5 + x) * 100}%`} y2={`${(0.5 + y) * 100}%`}>
            {colors.map((col, i) => {
              const [hex, alpha] = splitAlpha(col);
              return <Stop key={i} offset={stops?.[i] ?? i / Math.max(1, colors.length - 1)} stopColor={hex} stopOpacity={alpha} />;
            })}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** '#RRGGBBAA' or rgba() → [colour, opacity] for SVG stops. */
function splitAlpha(col: string): [string, number] {
  const m = col.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/);
  if (m) return [`rgb(${m[1]},${m[2]},${m[3]})`, m[4] === undefined ? 1 : Number(m[4])];
  if (/^#[0-9a-f]{8}$/i.test(col)) return [col.slice(0, 7), parseInt(col.slice(7), 16) / 255];
  return [col, 1];
}

/** Fades and lifts its children in when first shown. */
export function FadeIn({ children, delay = 0, style, from = 14 }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle>; from?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 420, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, delay]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>{children}</Animated.View>;
}

/** A pressable that springs down slightly when touched. */
export function PressScale({
  children,
  onPress,
  style,
  label,
  disabled,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  label?: string;
  disabled?: boolean;
}) {
  const s = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  // One animated Pressable, so layout styles (flex, % widths) apply to the element that sits in the layout.
  return (
    <AnimatedPressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} onPressIn={() => to(0.97)} onPressOut={() => to(1)} style={[style, { transform: [{ scale: s }] }]}>
      {children}
    </AnimatedPressable>
  );
}

/** A slow pulse (used for "live" dots and the coming-soon glow). */
export function Pulse({ children, style }: { children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.04] }) }] }]}>{children}</Animated.View>;
}

/** A photo by key from data/photos, falling back to a tinted brand gradient with an icon. */
/**
 * A photo by key, scaled to cover its frame. `focus` (web) keeps a part of the photo
 * in view when it is cropped, e.g. '30% 30%' keeps a face on the left; phones crop from the centre.
 */
export function Photo({ k, uri, icon, tint = 'sky', style, iconSize = 34, w, focus }: { k?: string; uri?: string; icon?: string; tint?: TintName; style?: StyleProp<ViewStyle>; iconSize?: number; w?: number; focus?: string }) {
  const { c } = useTheme();
  const src = uri ? { uri } : photoSource(k, w);
  const [failed, setFailed] = useState(false);
  const t = c.tints[tint];
  // Web: a plain <img> with object-fit, so every photo is scaled to cover its frame (and `focus` stays in view).
  const webUri = Platform.OS === 'web' && src && typeof src === 'object' && 'uri' in src ? (src as { uri?: string }).uri : undefined;
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: t.bg }, style]}>
      {webUri && !failed ? (
        React.createElement('img', { src: webUri, alt: '', onError: () => setFailed(true), style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: focus ?? 'center' } })
      ) : src && !failed ? (
        <Image source={src} onError={() => setFailed(true)} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
      ) : (
        <>
          <Gradient colors={[t.bg, mix(t.fg, 0.28)]} angle={150} />
          {icon ? (
            <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
              <Icon name={icon} size={iconSize} color={t.fg} />
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

/** A Sleek Services product or rental: the seller's own photo, else the photo library's picture of it. */
export function ItemPhoto({ item, style, iconSize = 28, w }: { item: Pick<ServiceItem, 'id' | 'icon' | 'photo'>; style?: StyleProp<ViewStyle>; iconSize?: number; w?: number }) {
  return <Photo k={`item.${item.id}`} uri={item.photo} icon={item.icon} tint="sky" iconSize={iconSize} w={w} style={style} />;
}

/** A small square photo of a trade (every trade has one), e.g. a DJ at the decks for DJ. */
export function TradeThumb({ categoryId, size = 48, radius: r = 12 }: { categoryId: string; size?: number; radius?: number }) {
  return <Photo k={tradePhotoKey(categoryId)} icon={category(categoryId).icon} tint="sky" iconSize={size * 0.42} w={Math.max(120, size * 3)} style={{ width: size, height: size, borderRadius: r }} />;
}

/** Hex colour at an opacity, as '#RRGGBBAA'. */
export function mix(hex: string, alpha: number) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  return hex + Math.round(alpha * 255).toString(16).padStart(2, '0');
}

/** A photo card with a dark fade at the bottom and a title over it. */
export function PhotoTile({
  k,
  icon,
  tint,
  title,
  subtitle,
  badge,
  onPress,
  width,
  height = 150,
  style,
}: {
  k?: string;
  icon?: string;
  tint?: TintName;
  title: string;
  subtitle?: string;
  badge?: string;
  onPress?: () => void;
  width?: number | `${number}%`;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <PressScale onPress={onPress} label={title} style={[{ width, height, borderRadius: radius.lg, overflow: 'hidden' }, style]}>
      <Photo k={k} icon={icon} tint={tint} style={StyleSheet.absoluteFill} iconSize={Math.min(40, height / 4)} />
      <Gradient colors={['rgba(5,18,45,0)', 'rgba(5,18,45,0.78)']} angle={180} stops={[0.35, 1]} />
      {badge ? (
        <View style={{ position: 'absolute', top: 10, left: 10, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 }}>
          <Txt v="tiny" color="#0B3D91">
            {badge}
          </Txt>
        </View>
      ) : null}
      <View style={{ position: 'absolute', left: 12, right: 12, bottom: 11 }}>
        <Txt v="bodyStrong" color="#FFFFFF" numberOfLines={1}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt v="small" color="rgba(255,255,255,0.82)" numberOfLines={1}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
    </PressScale>
  );
}

/** Section title with an optional "See all" link. */
export function RailHeader({ title, action = 'See all', to, onAction }: { title: string; action?: string | null; to?: string; onAction?: () => void }) {
  const { c } = useTheme();
  const go = onAction ?? (to ? () => router.push(to as never) : undefined);
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: space.xl, marginBottom: space.md }}>
      <Txt v="h2">{title}</Txt>
      {go && action ? (
        <Pressable onPress={go} hitSlop={8} accessibilityRole="button">
          <Row gap={2}>
            <Txt v="small" color={c.primary} style={{ fontWeight: '600' }}>
              {action}
            </Txt>
            <Icon name="chevron-forward" size={14} color={c.primary} />
          </Row>
        </Pressable>
      ) : null}
    </Row>
  );
}

/** A horizontal scroller that bleeds to the screen edge. */
export function Rail({ children, gap = space.md }: { children: React.ReactNode; gap?: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ paddingHorizontal: space.lg, gap }}>
      {children}
    </ScrollView>
  );
}

/** Small round icon on a tint (for chips, lists and quick actions). */
export function TintIcon({ name, tint = 'sky', size = 40, iconSize }: { name: string; tint?: TintName; size?: number; iconSize?: number }) {
  const { c } = useTheme();
  const t = c.tints[tint];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={iconSize ?? Math.round(size * 0.48)} color={t.fg} />
    </View>
  );
}

/** A rounded brand-gradient panel (hero cards, CTAs). */
export function GradientCard({ children, style, onPress, colors }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; colors?: string[] }) {
  const { c } = useTheme();
  const body = (
    <>
      <Gradient colors={colors ?? c.gradient} angle={120} />
      <View style={{ position: 'absolute', right: -40, top: -50, width: 170, height: 170, borderRadius: 85, backgroundColor: 'rgba(255,255,255,0.08)' }} />
      <View style={{ position: 'absolute', right: 30, bottom: -70, width: 130, height: 130, borderRadius: 65, backgroundColor: 'rgba(255,255,255,0.06)' }} />
      {children}
    </>
  );
  const base: StyleProp<ViewStyle> = [{ borderRadius: radius.xl, overflow: 'hidden', padding: space.lg }, style];
  return onPress ? (
    <PressScale onPress={onPress} style={base}>
      {body}
    </PressScale>
  ) : (
    <View style={base}>{body}</View>
  );
}

/** Slow pan-and-zoom on a photo, so still pictures feel alive (the "Ken Burns" effect). */
export function KenBurns({ k, icon, tint, style, duration = 9000, from = 1.02, to = 1.16 }: { k?: string; icon?: string; tint?: TintName; style?: StyleProp<ViewStyle>; duration?: number; from?: number; to?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, duration]);
  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) }, { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, -14] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }] },
        ]}
      >
        <Photo k={k} icon={icon} tint={tint} style={StyleSheet.absoluteFill} iconSize={56} />
      </Animated.View>
    </View>
  );
}

/** Shows the first `count` children, with a "See more" drop-down for the rest. */
export function Expandable({ children, count = 3, more = 'See more', less = 'Show less', gap = space.sm, showCount = true }: { children: React.ReactNode[]; count?: number; more?: string; less?: string; gap?: number; showCount?: boolean }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const turn = useRef(new Animated.Value(0)).current;
  const all = React.Children.toArray(children);
  const toggle = () => {
    Animated.timing(turn, { toValue: open ? 0 : 1, duration: 220, useNativeDriver: true }).start();
    setOpen(!open);
  };
  return (
    <View style={{ gap }}>
      {all.slice(0, count)}
      {open ? all.slice(count).map((ch, i) => <FadeIn key={i} delay={i * 40} from={8}>{ch}</FadeIn>) : null}
      {all.length > count ? (
        <Pressable onPress={toggle} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={6} style={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: c.primarySoft }}>
          <Txt v="small" color={c.primaryStrong} style={{ fontWeight: '600' }}>
            {open ? less : showCount ? `${more} (${all.length - count})` : more}
          </Txt>
          <Animated.View style={{ transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}>
            <Icon name="chevron-down" size={14} color={c.primaryStrong} />
          </Animated.View>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Children laid out in rows of `cols` equal columns (the web app's wide grids). One column = a plain stack. */
export function Grid({ cols, gap = space.md, children }: { cols: number; gap?: number; children: React.ReactNode }) {
  const all = React.Children.toArray(children);
  if (cols <= 1) return <View style={{ gap }}>{all}</View>;
  const rows: React.ReactNode[][] = [];
  for (let i = 0; i < all.length; i += cols) rows.push(all.slice(i, i + cols));
  return (
    <View style={{ gap }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap, alignItems: 'stretch' }}>
          {row.map((ch, k) => (
            <View key={k} style={{ flex: 1, minWidth: 0 }}>
              {ch}
            </View>
          ))}
          {Array.from({ length: cols - row.length }, (_, k) => (
            <View key={`f${k}`} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}
