import Constants from 'expo-constants';
import React, { useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import MapView, { PROVIDER_GOOGLE } from 'react-native-maps';
import { currentPosition } from '../services/position';
import { radius, space, useTheme } from '../theme';
import type { PinPickerProps } from './pinTypes';
import { Icon, Row, Txt } from './ui';

const GOOGLE = Platform.OS === 'android' || !!Constants.expoConfig?.extra?.googleMapsIos;

/** Phones: move the map until the pin sits on your door, or jump to where you're standing. */
export function PinPicker({ start, value, onChange, height = 300 }: PinPickerProps) {
  const { c, isDark } = useTheme();
  const map = useRef<MapView>(null);
  const [locating, setLocating] = useState(false);
  const [noFix, setNoFix] = useState(false);
  const from = value ?? start;
  const useMine = async () => {
    setLocating(true);
    setNoFix(false);
    const p = await currentPosition();
    setLocating(false);
    if (!p) return setNoFix(true);
    map.current?.animateToRegion({ latitude: p.lat, longitude: p.lng, latitudeDelta: 0.002, longitudeDelta: 0.002 }, 400);
    onChange({ lat: p.lat, lng: p.lng });
  };
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ height, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: c.border }}>
        <MapView
          ref={map}
          provider={GOOGLE ? PROVIDER_GOOGLE : undefined}
          style={{ flex: 1 }}
          initialRegion={{ latitude: from.lat, longitude: from.lng, latitudeDelta: 0.004, longitudeDelta: 0.004 }}
          onRegionChangeComplete={(r, d) => (d?.isGesture === false && !value ? undefined : onChange({ lat: r.latitude, lng: r.longitude }))}
          showsCompass={false}
          toolbarEnabled={false}
          userInterfaceStyle={isDark ? 'dark' : 'light'}
          accessibilityLabel="Move the map until the pin is on your door"
        />
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ marginTop: -36 }}>
            <Icon name="location" size={36} color={c.primaryStrong} />
          </View>
        </View>
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        <Pressable onPress={useMine} accessibilityRole="button" hitSlop={8} disabled={locating}>
          <Row gap={6}>
            <Icon name="navigate-outline" size={16} color={c.primaryStrong} />
            <Txt v="small" color={c.primaryStrong} style={{ fontWeight: '600' }}>
              {locating ? 'Finding you…' : 'I’m at the door now'}
            </Txt>
          </Row>
        </Pressable>
        <Txt v="small" muted>
          {noFix ? 'Location is off. Move the map instead.' : 'Move the map, not the pin'}
        </Txt>
      </Row>
    </View>
  );
}
