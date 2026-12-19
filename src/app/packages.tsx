import { router } from 'expo-router';
import React from 'react';
import { FadeIn, PhotoTile } from '../components/kit';
import { Screen } from '../components/ui';
import { PACKAGES } from '../data/showcase';
import { space } from '../theme';
import { naira } from '../utils/format';

/** All packages: several services that go together, booked in one tap. */
export default function Packages() {
  return (
    <Screen title="Packages">
      {PACKAGES.map((p, i) => (
        <FadeIn key={p.id} delay={i * 60}>
          <PhotoTile
            k={p.photo}
            icon={p.icon}
            tint={p.tint}
            title={p.title}
            subtitle={`${p.items.length} services · from ${naira(p.fromPrice)}`}
            badge={p.duration}
            height={160}
            style={{ marginBottom: space.md }}
            onPress={() => router.push({ pathname: '/package/[id]', params: { id: p.id } })}
          />
        </FadeIn>
      ))}
    </Screen>
  );
}
