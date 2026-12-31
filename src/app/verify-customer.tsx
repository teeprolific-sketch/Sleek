import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { FadeIn, TintIcon } from '../components/kit';
import { Banner, Button, Row, Screen, Spacer, Txt } from '../components/ui';
import { faceChecked } from '../domain/starter';
import { useMyCustomer } from '../store';
import { space } from '../theme';

const POINTS = [
  { icon: 'scan-outline', text: 'A few random movements' },
  { icon: 'chatbubble-ellipses-outline', text: 'Two quick questions, out loud' },
  { icon: 'id-card-outline', text: 'No ID card needed' },
];

/** Customers verify with their face: a live face check when they join, in the app or on the web. No ID card. */
export default function VerifyCustomer() {
  const me = useMyCustomer();
  if (!me) return null;
  const done = faceChecked(me.identity);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  return (
    <Screen
      title="Face check"
      footer={done ? <Button title="Done" onPress={close} /> : <Button title="Start face check" icon="scan-outline" onPress={() => router.push('/verify/liveness')} />}
    >
      {done ? (
        <Banner tone="success" icon="checkmark-circle" title="You’re verified" body="Your face check passed. You can book any artisan on Sleek." />
      ) : (
        <>
          <FadeIn>
            <Txt v="h2">Your face is your ID</Txt>
            <Txt muted style={{ marginTop: 4 }}>
              Do it once, before your first booking. It takes about a minute.
            </Txt>
          </FadeIn>
          <View style={{ marginTop: space.lg, gap: space.sm }}>
            {POINTS.map((p) => (
              <Row key={p.text} gap={space.md}>
                <TintIcon name={p.icon} tint="sky" size={34} />
                <Txt>{p.text}</Txt>
              </Row>
            ))}
          </View>
          <Spacer />
          <Banner tone="primary" icon="lock-closed" body="It proves you’re a real person and stops one person opening many accounts. Your face data goes only to our licensed verification partner. Artisans never see it." />
        </>
      )}
    </Screen>
  );
}
