import { router } from 'expo-router';
import React from 'react';
import { Banner, Card, ListItem, Screen } from '../../components/ui';
import { accountKindOf, POLICIES, POLICY_VERSION, visiblePolicies } from '../../legal/policies';
import { useCurrentUser } from '../../store';
import { space } from '../../theme';

/** Each account sees only the Privacy Policy and the terms for its own account type. */
export default function Policies() {
  const user = useCurrentUser();
  const kind = accountKindOf(user as { role: string; accountType?: string } | undefined);
  const consents = user && 'consents' in user ? user.consents ?? [] : [];
  const visible = kind ? POLICIES.filter((p) => visiblePolicies(kind).includes(p.id)) : POLICIES.filter((p) => p.id === 'terms' || p.id === 'privacy');
  return (
    <Screen title="Policies & rules" subtitle={`Version ${POLICY_VERSION}`}>
      <Banner tone="info" icon="document-text-outline" body="These are the Terms and Conditions for everyone, what Sleek does with your data, how money, refunds, splits and disputes work, and the penalties for breaking the rules. You see the Terms and Conditions, the Privacy Policy and the terms for your own account." />
      <Card style={{ marginTop: space.md }}>
        {visible.map((p) => {
          const agreed = consents.find((c) => c.policyId === p.id);
          return <ListItem key={p.id} icon={agreed ? 'checkmark-circle-outline' : 'document-text-outline'} title={p.title} subtitle={agreed ? `You agreed on ${new Date(agreed.at).toLocaleDateString('en-NG')}` : p.summary} onPress={() => router.push({ pathname: '/policies/[id]', params: { id: p.id } })} />;
        })}
      </Card>
    </Screen>
  );
}
