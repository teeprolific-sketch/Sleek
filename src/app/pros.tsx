import { useLocalSearchParams } from 'expo-router';
import { takesWork } from '../domain/activation';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { FadeIn } from '../components/kit';
import { ProviderCard } from '../components/providers';
import { Screen } from '../components/ui';
import { displayRating } from '../domain/trust';
import type { Artisan } from '../domain/types';
import { useStore } from '../store';
import { space } from '../theme';

const TITLE: Record<Artisan['accountType'], string> = { individual: 'Top artisans', team: 'Top teams', agency: 'Top agencies' };

/** Top artisans, teams or agencies, best first. */
export default function Pros() {
  const { kind = 'individual' } = useLocalSearchParams<{ kind?: Artisan['accountType'] }>();
  const artisans = useStore((s) => s.artisans);
  const jobs = useStore((s) => s.jobs);
  const list = useMemo(
    () =>
      artisans
        .filter((a) => a.accountType === kind && takesWork(a, jobs))
        .sort((x, y) => displayRating(y) * Math.log(2 + y.stats.completedJobs) - displayRating(x) * Math.log(2 + x.stats.completedJobs)),
    [artisans, jobs, kind],
  );
  return (
    <Screen title={TITLE[kind] ?? 'Top artisans'}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md }}>
        {list.map((a, i) => (
          <FadeIn key={a.id} delay={Math.min(i, 8) * 40} style={{ width: '48.5%' }}>
            <ProviderCard a={a} fill />
          </FadeIn>
        ))}
      </View>
    </Screen>
  );
}
