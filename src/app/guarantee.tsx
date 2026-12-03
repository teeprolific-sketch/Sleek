import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Banner, Button, Card, Icon, Row, Screen, Section, Txt } from '../components/ui';
import { PROTECTION_CAP, PROTECTION_DAYS, PROTECTION_MAX_JOB } from '../domain/protection';
import { space, useTheme } from '../theme';
import { naira } from '../utils/format';

/**
 * Sleek's guarantee in plain words: what's protected, what isn't, and how a
 * problem is handled. Written so it never promises more than Sleek can do.
 */
export default function Guarantee() {
  const { c } = useTheme();
  const List = ({ items, icon, color }: { items: string[]; icon: string; color: string }) => (
    <View style={{ gap: 10 }}>
      {items.map((x) => (
        <Row key={x} gap={space.sm} style={{ alignItems: 'flex-start' }}>
          <Icon name={icon} size={18} color={color} />
          <Txt style={{ flex: 1 }}>{x}</Txt>
        </Row>
      ))}
    </View>
  );
  return (
    <Screen title="Your protection on Sleek" subtitle="In plain words">
      <Txt v="h2">Two layers of protection</Txt>
      <Card style={{ marginTop: space.md, gap: 6 }}>
        <Row gap={space.sm}>
          <Icon name="lock-closed" color={c.primary} />
          <Txt v="bodyStrong">1. Before you approve: Sleek Protect Pay</Txt>
        </Row>
        <Txt v="small">Your money is in Sleek Protect Pay and protected. It doesn’t go to the artisan yet. If the work isn’t right, open a dispute before you approve. The money stays frozen until it’s sorted: released, refunded or split fairly.</Txt>
      </Card>
      <Card style={{ marginTop: space.sm, gap: 6 }}>
        <Row gap={space.sm}>
          <Icon name="ribbon" color={c.primary} />
          <Txt v="bodyStrong">2. After you approve: Sleek Protection</Txt>
        </Row>
        <Txt v="small">
          For {PROTECTION_DAYS} days after a job is approved, if the work fails because it was done badly, Sleek helps put it right, up to {naira(PROTECTION_CAP)} (or the job price, if that’s lower).
        </Txt>
      </Card>

      <Section title="What’s protected">
        <List
          icon="checkmark-circle"
          color={c.success}
          items={[
            'Workmanship problems that show up within 14 days of approval, such as a leak coming back or a fitting coming loose.',
            'Jobs paid fully through Sleek Protect Pay and done by the verified artisan or worker who was booked.',
            `Jobs up to ${naira(PROTECTION_MAX_JOB)}, with Trusted or highly rated artisans. High-risk trades (electrical, gas, roofing...) need the artisan’s certificate to be verified. Each artisan’s page and each job show whether it’s covered.`,
          ]}
        />
      </Section>

      <Section title="What isn’t">
        <List
          icon="close-circle"
          color={c.danger}
          items={[
            'Anything paid or agreed outside Sleek.',
            'Extra work that wasn’t agreed in the app.',
            'Materials or parts you supplied yourself, and normal wear and tear.',
            'Damage caused later by someone else, by misuse or by weather.',
            'Changes of taste, such as a colour you no longer like when the work matches what was agreed.',
            'Injury or major property damage. Sleek Protection is a service guarantee, not insurance. In those cases Sleek shares the job records with you, the police or an insurer to help. [Sleek to confirm any insurance partner.]',
          ]}
        />
      </Section>

      <Section title="How a problem is handled">
        <View style={{ gap: 12 }}>
          {[
            ['1', 'Tell us within 14 days', 'Open the job and choose “Problem after approval?”. Say what went wrong and take photos in the app.'],
            ['2', 'Sleek looks at it', 'We check the chat, the agreed price and scope, and the before and after photos. Usually within 3 working days.'],
            ['3', 'The artisan gets the first chance to fix it', 'Most problems are solved fastest by the same artisan coming back, at no extra cost to you.'],
            ['4', 'If they can’t or won’t', `Sleek arranges another verified artisan, or refunds you, up to ${naira(PROTECTION_CAP)}.`],
          ].map(([n, title, body]) => (
            <Row key={n} gap={space.md} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Txt color={c.primaryText} style={{ fontWeight: '800' }}>
                  {n}
                </Txt>
              </View>
              <View style={{ flex: 1 }}>
                <Txt v="bodyStrong">{title}</Txt>
                <Txt v="small" muted>
                  {body}
                </Txt>
              </View>
            </Row>
          ))}
        </View>
      </Section>

      <View style={{ marginTop: space.lg }}>
        <Banner tone="info" icon="information-circle-outline" body="We don’t promise every problem will be covered, but we do promise a fair look at every claim, a decision with a reason, and a second review if you disagree (ask within 14 days). The full rules are in your Customer Terms." />
      </View>
      <Button variant="ghost" title="Read the full terms" style={{ marginTop: space.md }} onPress={() => router.push('/policies')} />
    </Screen>
  );
}
