import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { FadeIn, GradientCard, TintIcon } from '../components/kit';
import { showMessage } from '../components/domain';
import { Button, EmptyState, Field, Icon, Row, Screen, Toggle, Txt } from '../components/ui';
import { MAX_FAMILY_MEMBERS } from '../domain/customerTrust';
import { useMyCustomer, useStore } from '../store';
import { radius, space, useTheme } from '../theme';

const RELATIONS = ['Spouse', 'Child', 'Parent', 'Sibling', 'Relative', 'Help'];

/** Family account: up to 30 members. By default the head approves each member's booking. */
export default function Family() {
  const { c } = useTheme();
  const me = useMyCustomer();
  const add = useStore((s) => s.addFamilyMember);
  const update = useStore((s) => s.updateFamilyMember);
  const remove = useStore((s) => s.removeFamilyMember);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('Child');
  const [phone, setPhone] = useState('');
  if (!me) return null;
  const members = me.family ?? [];

  if (me.accountKind !== 'family') {
    return (
      <Screen title="Family">
        <EmptyState icon="home-outline" title="Personal account" body="Family accounts let up to 30 people book under one account, with your approval." />
      </Screen>
    );
  }

  const save = () => {
    const r = add({ name, relation, phone });
    if (!r.ok) return showMessage('Can’t add', r.error);
    setName('');
    setPhone('');
    setAdding(false);
  };

  return (
    <Screen title="Family" footer={!adding && members.length < MAX_FAMILY_MEMBERS ? <Button title="Add a member" icon="person-add-outline" onPress={() => setAdding(true)} /> : undefined}>
      <FadeIn>
        <GradientCard>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <Txt v="small" color="#C7DBF7">
                Family members
              </Txt>
              <Txt v="display" color="#FFFFFF">
                {members.length}
                <Txt v="h3" color="#C7DBF7">
                  {' '}
                  / {MAX_FAMILY_MEMBERS}
                </Txt>
              </Txt>
            </View>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="home" size={24} color="#FFFFFF" />
            </View>
          </Row>
          <Txt v="small" color="#DCEBFB" style={{ marginTop: space.sm }}>
            You approve their bookings. Payments stay protected.
          </Txt>
        </GradientCard>
      </FadeIn>

      {adding ? (
        <FadeIn style={{ marginTop: space.lg }}>
          <Field label="Name" value={name} onChangeText={setName} autoCapitalize="words" placeholder="e.g. Tobi Johnson" />
          <Row gap={space.sm} wrap style={{ marginBottom: space.md }}>
            {RELATIONS.map((r) => (
              <Pressable key={r} onPress={() => setRelation(r)} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: relation === r ? c.heroBg : c.card, borderWidth: 1, borderColor: relation === r ? c.heroBg : c.border }}>
                <Txt v="small" color={relation === r ? '#FFFFFF' : c.text}>
                  {r}
                </Txt>
              </Pressable>
            ))}
          </Row>
          <Field label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="0803 123 4567" />
          <Row gap={space.sm}>
            <Button title="Cancel" variant="secondary" full={false} style={{ flex: 1 }} onPress={() => setAdding(false)} />
            <Button title="Add" full={false} style={{ flex: 1 }} onPress={save} />
          </Row>
        </FadeIn>
      ) : null}

      <View style={{ marginTop: space.lg }}>
        {members.length ? (
          members.map((m, i) => (
            <FadeIn key={m.id} delay={i * 40}>
              <View style={{ backgroundColor: c.card, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, padding: space.md, marginBottom: space.sm }}>
                <Row gap={space.md}>
                  <TintIcon name="person-outline" tint={(['sky', 'rose', 'violet', 'gold', 'teal', 'green'] as const)[i % 6]} />
                  <View style={{ flex: 1 }}>
                    <Txt v="bodyStrong">{m.name}</Txt>
                    <Txt v="small" muted>
                      {m.relation}
                    </Txt>
                  </View>
                  <Pressable onPress={() => remove(m.id)} accessibilityLabel={`Remove ${m.name}`} hitSlop={8}>
                    <Icon name="trash-outline" size={18} color={c.textMuted} />
                  </Pressable>
                </Row>
                <Row style={{ justifyContent: 'space-between', marginTop: space.md }}>
                  <Txt v="small">I approve each booking</Txt>
                  <Toggle value={m.needsApproval} onChange={(v) => update(m.id, { needsApproval: v })} label="Approve each booking" />
                </Row>
              </View>
            </FadeIn>
          ))
        ) : !adding ? (
          <EmptyState icon="people-outline" title="No members yet" body="Add the people who’ll book under your account." />
        ) : null}
      </View>
    </Screen>
  );
}
