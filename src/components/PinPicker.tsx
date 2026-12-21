import React, { useMemo, useState } from 'react';
import { Pressable, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { currentPosition } from '../services/position';
import { radius, space, useTheme } from '../theme';
import { metresFrom, offsetBy, type PinPickerProps } from './pinTypes';
import { Icon, Row, Txt } from './ui';

/** Metres shown across the map's width. Close enough to pick a gate on a street. */
const SPAN_M = 400;

/**
 * Web and preview: a drawn street map. Tap where your door is to drop the pin, or use your
 * location. Phones use PinPicker.native.tsx (a real map you drag under the pin).
 */
export function PinPicker({ start, value, onChange, height = 300 }: PinPickerProps) {
  const { c } = useTheme();
  const [w, setW] = useState(340);
  const [centre, setCentre] = useState(start);
  const [locating, setLocating] = useState(false);
  const [noFix, setNoFix] = useState(false);
  const px = w / SPAN_M;
  const pin = useMemo(() => {
    if (!value) return null;
    const [dx, dy] = metresFrom(centre, value);
    return { x: w / 2 + dx * px, y: height / 2 + dy * px };
  }, [value, centre, w, px, height]);

  const tap = (e: GestureResponderEvent) => {
    const n = e.nativeEvent as unknown as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number };
    const x = n.locationX ?? n.offsetX;
    const y = n.locationY ?? n.offsetY;
    if (x == null || y == null) return;
    onChange(offsetBy(centre, (x - w / 2) / px, (y - height / 2) / px));
  };
  const useMine = async () => {
    setLocating(true);
    setNoFix(false);
    const p = await currentPosition();
    setLocating(false);
    if (!p) return setNoFix(true);
    setCentre(p);
    onChange(p);
  };

  // A quiet street grid: two main roads and side streets.
  const streets = [0.18, 0.42, 0.7].map((f) => `M0 ${f * height} H${w}`).join(' ') + ' ' + [0.22, 0.55, 0.84].map((f) => `M${f * w} 0 V${height}`).join(' ');
  return (
    <View style={{ gap: space.sm }}>
      <Pressable onPress={tap} accessibilityRole="button" accessibilityLabel="Tap the map where your door is" onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ height, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: c.border }}>
        <Svg width={w} height={height} pointerEvents="none">
          <Rect x={0} y={0} width={w} height={height} fill={c.neutralSoft} />
          <Path d={streets} stroke={c.card} strokeWidth={14} strokeLinecap="round" />
          <Path d={`M0 ${0.42 * height} H${w} M${0.55 * w} 0 V${height}`} stroke={c.card} strokeWidth={22} />
        </Svg>
        {pin ? (
          <View pointerEvents="none" style={{ position: 'absolute', left: pin.x - 18, top: pin.y - 36, alignItems: 'center' }}>
            <Icon name="location" size={36} color={c.primaryStrong} />
          </View>
        ) : (
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: space.md, alignItems: 'center' }}>
            <View style={{ backgroundColor: c.card, paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill }}>
              <Txt v="small">Tap where your door is</Txt>
            </View>
          </View>
        )}
      </Pressable>
      <Row style={{ justifyContent: 'space-between' }}>
        <Pressable onPress={useMine} accessibilityRole="button" hitSlop={8} disabled={locating}>
          <Row gap={6}>
            <Icon name="navigate-outline" size={16} color={c.primaryStrong} />
            <Txt v="small" color={c.primaryStrong} style={{ fontWeight: '600' }}>
              {locating ? 'Finding you…' : 'I’m at the door now'}
            </Txt>
          </Row>
        </Pressable>
        {noFix ? (
          <Txt v="small" muted>
            Location is off. Tap the map instead.
          </Txt>
        ) : null}
      </Row>
    </View>
  );
}
