import { router } from 'expo-router';
import React, { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RULES, type RuleId } from '../data/rules';
import { useStore } from '../store';
import { radius, space, useSheet, useTheme } from '../theme';
import { Button, Icon, Row, Txt } from './ui';

/** A small "Why?" link that explains a rule, so people don't feel blocked by it. */
export function WhyRule({ id, label = 'Why?', color }: { id: RuleId; label?: string; color?: string }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={RULES[id].title} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Icon name="help-circle-outline" size={15} color={color ?? c.primary} />
        <Txt v="small" color={color ?? c.primary} style={{ fontWeight: '700' }}>
          {label}
        </Txt>
      </Pressable>
      <RuleSheet id={open ? id : null} onClose={() => setOpen(false)} />
    </>
  );
}

export function RuleSheet({ id, onClose }: { id: RuleId | null; onClose: () => void }) {
  const { c } = useTheme();
  const sheet = useSheet();
  const role = useStore((s) => s.session.role);
  if (!id) return null;
  const r = RULES[id];
  const pro = role === 'artisan' || role === 'seller' || role === 'rider';
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={[{ flex: 1, backgroundColor: 'rgba(4,20,52,0.45)' }, sheet.backdrop]}>
        <SafeAreaView edges={['bottom']} style={[{ backgroundColor: c.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.lg, gap: space.md }, sheet.panel]}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="h3" style={{ flex: 1 }}>
              {r.title}
            </Txt>
            <Pressable onPress={onClose} accessibilityLabel="Close" hitSlop={10}>
              <Icon name="close" size={24} color={c.textMuted} />
            </Pressable>
          </Row>
          <Block icon="list-outline" title="The rule" body={r.rule} />
          <Block icon="shield-checkmark-outline" title="Why it exists" body={r.why} />
          <Block icon="person-outline" title="What it means for you" body={pro ? r.forPros : r.forCustomers} />
          <Button title="Got it" onPress={onClose} />
          <Pressable onPress={() => { onClose(); router.push('/trust-safety'); }} style={{ alignSelf: 'center' }}>
            <Txt v="small" color={c.primary}>
              All safety rules
            </Txt>
          </Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function Block({ icon, title, body }: { icon: string; title: string; body: string }) {
  const { c } = useTheme();
  return (
    <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
      <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={17} color={c.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt v="small" muted style={{ fontWeight: '700' }}>
          {title}
        </Txt>
        <Txt>{body}</Txt>
      </View>
    </Row>
  );
}

/** First-time intro: the few rules that matter, each with a "Why?". Shown once. */
export function RulesIntro({ who }: { who: 'customer' | 'pro' }) {
  const { c } = useTheme();
  const id = `rules_intro_${who}`;
  const seen = useStore((s) => (s.settings.seenTips ?? []).includes(id));
  const dismiss = useStore((s) => s.dismissTip);
  const [sheet, setSheet] = useState<RuleId | null>(null);
  if (seen) return null;
  const items: [RuleId, string, string][] =
    who === 'customer'
      ? [
          ['payInApp', 'wallet-outline', 'You only pay for work you approve'],
          ['contacts', 'chatbubbles-outline', 'Chat stays in Sleek until you’ve paid'],
          ['verification', 'shield-checkmark-outline', 'Every professional is checked'],
          ['pricePool', 'pricetag-outline', 'Agree the price before anything starts'],
        ]
      : [
          ['payInApp', 'wallet-outline', 'The money is in Sleek Protect Pay before you start'],
          ['contacts', 'chatbubbles-outline', 'Keep chat and payment inside Sleek'],
          ['proof', 'camera-outline', 'Proof photos get you paid faster'],
          ['autoRelease', 'time-outline', 'You’re paid even if a customer goes quiet'],
        ];
  return (
    <View style={{ borderRadius: radius.lg, backgroundColor: c.primarySoft, padding: space.md, marginVertical: space.sm, gap: space.sm }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="bodyStrong">New here? How Sleek protects you</Txt>
        <Pressable onPress={() => dismiss(id)} accessibilityLabel="Dismiss" hitSlop={10}>
          <Icon name="close" size={18} color={c.textMuted} />
        </Pressable>
      </Row>
      {items.map(([rid, icon, text]) => (
        <Row key={rid} gap={space.sm}>
          <Icon name={icon} size={18} color={c.primary} />
          <Txt v="small" style={{ flex: 1 }}>
            {text}
          </Txt>
          <Pressable onPress={() => setSheet(rid)} hitSlop={8} accessibilityRole="button" accessibilityLabel={RULES[rid].title}>
            <Txt v="small" color={c.primary} style={{ fontWeight: '700' }}>
              Why?
            </Txt>
          </Pressable>
        </Row>
      ))}
      <Pressable onPress={() => dismiss(id)} style={{ alignSelf: 'flex-end' }}>
        <Txt v="small" color={c.primary} style={{ fontWeight: '700' }}>
          Got it
        </Txt>
      </Pressable>
      <RuleSheet id={sheet} onClose={() => setSheet(null)} />
    </View>
  );
}
