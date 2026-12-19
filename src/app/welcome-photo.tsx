import { router } from 'expo-router';
import React from 'react';
import { Image, View } from 'react-native';
import { FadeIn, GradientCard, Pulse } from '../components/kit';
import { showMessage } from '../components/domain';
import { Button, Icon, Screen, Txt } from '../components/ui';
import { useMyCustomer, useStore } from '../store';
import { space, useTheme } from '../theme';
import { requestCapture } from '../utils/captureBus';

/** The only check a new customer needs: a profile photo, taken in the Sleek camera. */
export default function WelcomePhoto() {
  const { c } = useTheme();
  const me = useMyCustomer();
  const setPhoto = useStore((s) => s.setCustomerPhoto);
  const take = () =>
    requestCapture('profile_photo', (uri) => {
      const r = setPhoto(uri);
      if (!r.ok) showMessage('Photo not saved', r.error);
    });
  const has = !!me?.photoUri;
  return (
    <Screen back={false} footer={has ? <Button title="Start exploring" icon="arrow-forward" onPress={() => router.replace(me?.accountKind === 'family' ? '/family' : '/home')} /> : <Button title="Take my photo" icon="camera" onPress={take} />}>
      <FadeIn>
        <GradientCard style={{ alignItems: 'center', paddingVertical: space.xxl }}>
          <Pulse style={{ width: 132, height: 132, borderRadius: 66, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: '#FFFFFF', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
              {has ? <Image source={{ uri: me!.photoUri }} style={{ width: 112, height: 112 }} /> : <Icon name="person" size={54} color={c.primary} />}
            </View>
          </Pulse>
          <Txt v="h1" color="#FFFFFF" center style={{ marginTop: space.lg }}>
            {has ? `Looking good, ${me?.name.split(' ')[0]}` : 'Add your photo'}
          </Txt>
          <Txt color="#DCEBFB" center style={{ marginTop: 6, maxWidth: 260 }}>
            {has ? 'You’re all set to book.' : 'So artisans know who to expect. That’s all you need.'}
          </Txt>
        </GradientCard>
      </FadeIn>
      {has ? <Button variant="ghost" title="Retake photo" onPress={take} style={{ marginTop: space.md }} /> : null}
    </Screen>
  );
}
