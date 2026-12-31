import { router } from 'expo-router';
import { View } from 'react-native';
import { WhyRule } from '../../components/WhyRule';
import React, { useState } from 'react';
import { showMessage } from '../../components/domain';
import { GUARDIAN_RELATIONSHIP, isMinor } from '../../domain/age';
import { Select } from '../../components/Select';
import { Banner, Button, Field, Screen, Spacer, Txt } from '../../components/ui';

const RELATIONSHIPS = [GUARDIAN_RELATIONSHIP, 'Current or former employer', 'Master who trained me (apprenticeship)', 'Trade association chairman or leader', 'Religious leader (pastor, imam)', 'Senior family member', 'Community or traditional leader', 'Teacher or lecturer', 'Landlord', 'Long-time customer', 'Family friend'];
import { useStore } from '../../store';
import { useTheme } from '../../theme';

/**
 * A guarantor vouches for the professional. Phase 1: they read back the code we
 * text them. Phase 2 (sent automatically after): a private live link, valid 48
 * hours, for a short video and a photo of their ID.
 */
export default function GuarantorStep() {
  const setGuarantor = useStore((s) => s.setGuarantor);
  const confirmGuarantor = useStore((s) => s.confirmGuarantor);
  const owner = useStore((s) => s.artisans.find((a) => a.id === s.session.userId) ?? s.sellers.find((x) => x.id === s.session.userId) ?? s.couriers.find((x) => x.id === s.session.userId));
  const existing = owner?.guarantor;
  const minor = isMinor(owner);
  const [name, setName] = useState(existing?.name ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [relationship, setRelationship] = useState(minor ? GUARDIAN_RELATIONSHIP : existing?.relationship ?? '');
  const [occupation, setOccupation] = useState(existing?.occupation ?? '');
  const [sent, setSent] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { c } = useTheme();
  /** Which box a message belongs to, so it shows under that box. */
  const boxOf = (m: string): 'name' | 'phone' | 'relationship' | 'occupation' | null =>
    /phone|mobile number/i.test(m) ? 'phone' : /full name|own guarantor/i.test(m) ? 'name' : /how you know/i.test(m) ? 'relationship' : /occupation/i.test(m) ? 'occupation' : null;
  const errorFor = (box: 'name' | 'phone' | 'relationship' | 'occupation') => (error && boxOf(error) === box ? error : undefined);

  if (sent) {
    return (
      <Screen title="Guarantor confirmation" footer={<Button title="Confirm guarantor" onPress={() => { const r = confirmGuarantor(code); if (!r.ok) return setError(r.error); showMessage('Code confirmed', `We’ve now texted ${name.split(' ')[0]} a private live link. Within 48 hours they record a short video (full name, occupation and one question) and photograph their ID. You can keep setting up meanwhile.`); router.replace('/verify'); }} />}>
        <Txt>We texted {name.split(' ')[0]} a code and a short note explaining that you named them as your guarantor on Sleek. Ask them for the code.</Txt>
        <Spacer />
        <Banner tone="info" icon="chatbox-ellipses-outline" title="Simulated SMS to your guarantor (Termii)" body={`Sleek: ${name.split(' ')[0]}, you were named as a guarantor. If you agree, share this code: ${sent}. If you don’t know this person, ignore this message.`} />
        <Field label="Code from your guarantor" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="••••••" error={error} />
        <Button variant="ghost" title="Change guarantor" onPress={() => setSent(null)} />
      </Screen>
    );
  }
  return (
    <Screen title="Your guarantor" subtitle="Someone who knows you and vouches for you" footer={<Button title="Send code to guarantor" onPress={() => { const r = setGuarantor({ name, phone, relationship, occupation }); if (!r.ok) return setError(r.error); setError(null); setSent(r.value); }} />}>
      {minor ? null : <Banner tone="primary" icon="people-outline" body="Choose an adult who has known you for at least a year, such as an employer, a trade association head, a religious leader or a senior family member. They can’t be you, and they can only guarantee one Sleek account." />}
      <View style={{ marginTop: 8 }}>
        <WhyRule id="guarantor" label="Why do I need a guarantor?" />
      </View>
      <Spacer h={8} />
      <Banner tone="info" icon="list-outline" body="Two steps for them: 1) read you the code we text them; 2) open a private link (valid 48 hours), say their full name, occupation and home address and answer one question on video, and photograph their own ID card or passport. You can carry on setting up, but you can’t receive work until the Sleek team verifies them (within 24 hours)." />
      <Spacer />
      <Field label="Guarantor’s full name" value={name} onChangeText={setName} autoCapitalize="words" placeholder="First name and surname" error={errorFor('name')} />
      <Field label="Guarantor’s phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="0803 123 4567" error={errorFor('phone')} />
      {minor ? (
        <Banner tone="info" icon="people-outline" title="Your parent or legal guardian" body="You’re under 18, so your guarantor must be your parent or legal guardian. In their live video they also confirm that they consent to you working on Sleek." />
      ) : (
        <Select label="How do you know them?" placeholder="Choose" options={RELATIONSHIPS} value={relationship} onChange={setRelationship} allowCustom />
      )}
      {errorFor('relationship') ? (
        <Txt v="small" color={c.danger} style={{ marginTop: -4, marginBottom: 8 }}>
          {errorFor('relationship')}
        </Txt>
      ) : null}
      <Field label="Their occupation" value={occupation} onChangeText={setOccupation} placeholder="e.g. Head of Ladipo Mechanics Association" error={errorFor('occupation')} />
      {error && !boxOf(error) ? <Banner tone="danger" icon="alert-circle-outline" body={error} /> : null}
    </Screen>
  );
}
