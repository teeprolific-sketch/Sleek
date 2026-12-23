import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Banner, Screen, Section, Txt } from '../../components/ui';
import { accountKindOf, POLICIES, POLICY_VERSION, visiblePolicies, type PolicyId } from '../../legal/policies';
import { useCurrentUser } from '../../store';
import { space, useTheme } from '../../theme';

export default function PolicyView() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: PolicyId }>();
  const user = useCurrentUser();
  const kind = accountKindOf(user as { role: string; accountType?: string } | undefined);
  const p = POLICIES.find((x) => x.id === id);
  if (!p) return <Screen title="Policy">{<Txt>Not found.</Txt>}</Screen>;
  // Signed in: only your own account's terms (and the Privacy Policy). Before sign-up, the terms of the account being created are shown.
  if (kind && !visiblePolicies(kind).includes(p.id)) return <Screen title="Policy">{<Banner tone="info" icon="lock-closed-outline" body="These terms are for a different type of account. Your own terms are in Profile → Policies & rules." />}</Screen>;
  return (
    <Screen title={p.title} subtitle={`Version ${POLICY_VERSION}`}>
      <Banner tone="warning" icon="create-outline" body="Draft for review. Items in [square brackets] still need Sleek’s details or decisions." />
      <Txt muted style={{ marginTop: space.md }}>
        {p.summary}
      </Txt>
      {p.sections.map((s) => (
        <Section key={s.heading} title={s.heading}>
          <View style={{ gap: 8 }}>
            {s.body.map((b, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
                <Txt color={c.primary}>•</Txt>
                <Txt style={{ flex: 1 }}>{b}</Txt>
              </View>
            ))}
          </View>
        </Section>
      ))}
    </Screen>
  );
}
