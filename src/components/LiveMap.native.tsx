import * as Location from 'expo-location';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { useTheme } from '../theme';
import { initials } from '../utils/format';
import { LiveMapDrawn } from './LiveMapDrawn';
import type { LiveMapProps } from './liveMapTypes';
import { Icon, Txt } from './ui';

/** Google Maps on Android, and on iPhone when the build has GOOGLE_MAPS_IOS_KEY (Apple Maps otherwise). */
const GOOGLE = Platform.OS === 'android' || !!Constants.expoConfig?.extra?.googleMapsIos;

/**
 * Real map on phones: Google Maps (see GOOGLE above; keys come from app.config.js at build time). Shows the route, the pro moving and the
 * job address. "Locate me" asks for location permission only when tapped.
 */
export function LiveMap(props: LiveMapProps) {
  const { from, to, position, mover, moverColor, moverIsMe, toLabel, isLive, height = 440 } = props;
  const { c, isDark } = useTheme();
  const map = useRef<MapView>(null);
  const [showMe, setShowMe] = useState(false);
  const [denied, setDenied] = useState(false);
  const fitted = useRef(false);

  const here = position ?? from ?? null;
  useEffect(() => {
    if (fitted.current || !from || !to) return;
    fitted.current = true;
    const t = setTimeout(() => map.current?.fitToCoordinates([here ?? from, to].map((p) => ({ latitude: p.lat, longitude: p.lng })), { edgePadding: { top: 120, right: 60, bottom: 80, left: 60 }, animated: false }), 300);
    return () => clearTimeout(t);
  }, [from, to, here]);

  if (!from || !to) return <LiveMapDrawn {...props} />;

  const ll = (p: { lat: number; lng: number }) => ({ latitude: p.lat, longitude: p.lng });
  const locateMe = async () => {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return setDenied(true);
    setShowMe(true);
    const me = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    map.current?.animateToRegion({ latitude: me.coords.latitude, longitude: me.coords.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 500);
  };
  const fitBoth = () => map.current?.fitToCoordinates([ll(here ?? from), ll(to)], { edgePadding: { top: 120, right: 60, bottom: 80, left: 60 }, animated: true });

  return (
    <View style={{ height }}>
      <MapView
        ref={map}
        provider={GOOGLE ? PROVIDER_GOOGLE : undefined}
        style={{ flex: 1 }}
        initialRegion={{ latitude: (from.lat + to.lat) / 2, longitude: (from.lng + to.lng) / 2, latitudeDelta: Math.max(0.02, Math.abs(from.lat - to.lat) * 2), longitudeDelta: Math.max(0.02, Math.abs(from.lng - to.lng) * 2) }}
        showsUserLocation={showMe}
        showsMyLocationButton={false}
        showsCompass={false}
        toolbarEnabled={false}
        userInterfaceStyle={isDark ? 'dark' : 'light'}
        accessibilityLabel="Live map"
      >
        {here ? <Polyline coordinates={[ll(from), ll(here)]} strokeColor="rgba(14,165,233,0.35)" strokeWidth={5} /> : null}
        <Polyline coordinates={[ll(here ?? from), ll(to)]} strokeColor="#0B3D91" strokeWidth={5} lineDashPattern={isLive ? undefined : [1]} />
        <Marker coordinate={ll(to)} title={toLabel} anchor={{ x: 0.5, y: 1 }}>
          <View style={{ alignItems: 'center' }}>
            <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#0B3D91', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#FFFFFF' }}>
              <Icon name="home" size={16} color="#FFFFFF" />
            </View>
            <View style={{ width: 3, height: 8, backgroundColor: '#0B3D91' }} />
          </View>
        </Marker>
        {here ? (
          <Marker coordinate={ll(here)} title={moverIsMe ? 'You' : mover} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: moverColor + '33', alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: moverColor, borderWidth: 3, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                <Txt v="tiny" color="#FFFFFF" style={{ fontWeight: '800' }}>
                  {moverIsMe ? 'YOU' : initials(mover)}
                </Txt>
              </View>
            </View>
          </Marker>
        ) : null}
      </MapView>
      <View style={{ position: 'absolute', right: 14, bottom: 44, gap: 10 }}>
        <Pressable onPress={locateMe} accessibilityRole="button" accessibilityLabel="Show where I am" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center', elevation: 3, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } }}>
          <Icon name="locate" size={20} color={c.primary} />
        </Pressable>
        <Pressable onPress={fitBoth} accessibilityRole="button" accessibilityLabel="Show the whole trip" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center', elevation: 3, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } }}>
          <Icon name="scan-outline" size={20} color={c.text} />
        </Pressable>
      </View>
      {denied ? (
        <View style={{ position: 'absolute', left: 14, right: 70, bottom: 44, backgroundColor: c.card, borderRadius: 12, padding: 10 }}>
          <Txt v="tiny">Allow location in Settings to see yourself on the map.</Txt>
        </View>
      ) : null}
    </View>
  );
}
