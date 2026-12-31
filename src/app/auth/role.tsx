import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Banner, Button, Field, Icon, Row, Screen, Spacer, Steps, Txt } from '../../components/ui';
import { LocationSelect, Select } from '../../components/Select';
import { ageProblem, isMinor, MIN_PRO_AGE } from '../../domain/age';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
import type { ArtisanAccountType, AuthProvider } from '../../domain/types';
import { POLICY_VERSION, policiesFor, policy } from '../../legal/policies';
import { useStore } from '../../store';
import { FadeIn, Photo, PressScale } from '../../components/kit';
import { radius, space, useTheme, type TintName } from '../../theme';

type Choice = 'customer' | ArtisanAccountType | 'seller' | 'rider';

const TITLE: Record<Choice, string> = {
  customer: 'Customer',
  individual: 'Individual artisan',
  team: 'Team',
  agency: 'Agency',
  seller: 'Sleek Services',
  rider: 'Sleek Services delivery',
};

const PRO_KINDS: { value: ArtisanAccountType; icon: string; title: string; body: string; tint: TintName }[] = [
  { value: 'individual', icon: 'person-outline', title: 'Individual', body: 'Just you', tint: 'sky' },
  { value: 'team', icon: 'people-outline', title: 'Team', body: '2 or more of you', tint: 'violet' },
  { value: 'agency', icon: 'business-outline', title: 'Agency', body: 'A registered business', tint: 'gold' },
];
const CUSTOMER_KINDS: { value: 'personal' | 'family'; icon: string; title: string; body: string; tint: TintName }[] = [
  { value: 'personal', icon: 'person-circle-outline', title: 'Personal', body: 'Just for me', tint: 'sky' },
  { value: 'family', icon: 'home-outline', title: 'Family', body: 'Up to 30 members', tint: 'rose' },
];

const CHECKS: Record<Choice, string> = {
  customer: 'A quick live face check when you join, about a minute. No ID card, ever.',
  individual: 'Start with a live face check, your trades and a video of you at work, face showing. Once the Sleek team approves it (within 24 hours), take your first job. After that: your ID and a guarantor.',
  team: 'Start with a live face check, your trades and a video of your work, face showing. Once the Sleek team approves it, take your first job. After that: your ID, a guarantor and team details. No CAC needed.',
  agency: 'Start with a director’s live face check, your trades and a video of your work, face showing. Once the Sleek team approves it, take your first job. After that: the director’s ID, a guarantor and your CAC registration.',
  seller: 'Before you can sell: a live face check, then your ID, and a guarantor (SMS code, then a live video and their ID). You don’t need a registered business (CAC). The Sleek team reviews within 24 hours.',
  rider: 'Before you can deliver: a live face check, then your ID, a guarantor (SMS code, then a live video and their ID) and your vehicle, plate and driver’s licence. The Sleek team reviews within 24 hours.',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const PHONE_RE = /^(0[789][01]\d{8}|234[789][01]\d{8})$/;

export default function RoleSelect() {
  const { c } = useTheme();
  const p = useLocalSearchParams<{ provider?: AuthProvider; phone?: string; email?: string; name?: string }>();
  const provider: AuthProvider = p.provider ?? 'phone';
  const register = useStore((s) => s.register);
  const sendEmailCode = useStore((s) => s.sendEmailCode);
  const sendSignInCode = useStore((s) => s.sendSignInCode);
  const [choice, setChoice] = useState<Choice>('customer');
  const [side, setSide] = useState<'customer' | 'pro'>('customer');
  const [customerKind, setCustomerKind] = useState<'personal' | 'family'>('personal');
  const [name, setName] = useState(p.name ?? '');
  const [business, setBusiness] = useState('');
  const [email, setEmail] = useState(p.email ?? '');
  const [phone, setPhone] = useState(p.phone ?? '');
  const [city, setCity] = useState('Lagos');
  const [area, setArea] = useState('');
  const [referral, setReferral] = useState('');
  const [dob, setDob] = useState({ d: '', m: '', y: '' });
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianOk, setGuardianOk] = useState(false);
  const dateOfBirth = dob.d && dob.m && dob.y ? `${dob.y}-${dob.m.padStart(2, '0')}-${dob.d.padStart(2, '0')}` : undefined;
  const [agreed, setAgreed] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<'type' | 'details' | 'phone_code' | 'email_code'>('type');
  const [sent, setSent] = useState('');
  const [code, setCode] = useState('');

  const pro = choice !== 'customer';
  const needsBusiness = choice === 'team' || choice === 'agency';
  const required = policiesFor(choice);
  const phoneKnown = !!p.phone;
  const emailKnown = !!p.email;
  const digits = phone.replace(/\D/g, '');

  const validate = () => {
    if (name.trim().split(/\s+/).length < 2) return pro ? 'Enter your first and last name exactly as on your ID.' : 'Enter your first and last name.';
    if (choice === 'agency' && business.trim().length < 2) return 'Enter your agency or company name.';
    const ageErr = ageProblem(choice, dateOfBirth);
    if (ageErr) return ageErr;
    if (choice === 'customer' && isMinor({ dateOfBirth })) {
      if (guardianName.trim().split(/\s+/).length < 2 || guardianPhone.replace(/\D/g, '').length < 10) return 'You’re under 18: add your parent or guardian’s full name and phone number.';
      if (!guardianOk) return 'Confirm that your parent or guardian agrees.';
    }
    if (!PHONE_RE.test(digits)) return 'Enter a valid Nigerian mobile number. It’s needed for job alerts and for the other side to reach you after payment.';
    if ((pro || email.trim()) && !EMAIL_RE.test(email.trim())) return pro ? 'Enter a valid email. Your verification results are sent there.' : 'Check your email address, or leave it empty.';
    if (!city) return 'Choose your state and city.';
    if (area.trim().length < 2) return 'Choose your area (or type it if it isn’t listed).';
    if (!required.every((id) => agreed[id])) return 'Read and agree to each policy to continue.';
    return null;
  };

  const create = () => {
    const at = new Date().toISOString();
    const res = register({
      phone: digits,
      name: name.trim(),
      role: choice === 'customer' ? 'customer' : choice === 'seller' ? 'seller' : choice === 'rider' ? 'rider' : 'artisan',
      accountType: choice === 'customer' || choice === 'seller' || choice === 'rider' ? undefined : choice,
      businessName: business.trim() || undefined,
      email: email.trim() || undefined,
      city,
      area: area.trim(),
      referralCode: referral.trim() || undefined,
      dateOfBirth,
      guardian: choice === 'customer' && isMinor({ dateOfBirth }) ? { name: guardianName, phone: guardianPhone } : undefined,
      authProvider: provider,
      consents: required.map((id) => ({ policyId: id, version: POLICY_VERSION, at })),
      customerKind: choice === 'customer' ? customerKind : undefined,
    });
    if (!res.ok) return setError(res.error);
    router.replace(choice === 'customer' ? '/verify-customer' : '/verify');
  };

  // After the details: confirm whatever the sign-in didn't already prove.
  const next = (from: 'details' | 'phone_code') => {
    if (from === 'details' && !phoneKnown) {
      setSent(sendSignInCode(digits));
      setCode('');
      return setStage('phone_code');
    }
    if (!emailKnown && email.trim() && (pro || provider === 'phone')) {
      setSent(sendEmailCode(email.trim()));
      setCode('');
      return setStage('email_code');
    }
    create();
  };

  const submit = () => {
    const err = validate();
    if (err) return setError(err);
    setError(null);
    next('details');
  };

  if (stage === 'type') {
    const pick = (sd: 'customer' | 'pro') => {
      setSide(sd);
      setChoice(sd === 'customer' ? 'customer' : choice === 'customer' || choice === 'seller' || choice === 'rider' ? 'individual' : choice);
    };
    return (
      <Screen title="Create your account" subtitle={provider === 'phone' ? undefined : `Signed in with ${provider === 'google' ? 'Google' : provider === 'apple' ? 'Apple' : 'email'}`} footer={<Button title="Continue" onPress={() => setStage('details')} />}>
        <Txt v="h1">I’m joining as</Txt>
        <Row gap={space.sm} style={{ marginTop: space.lg }}>
          {([
            { v: 'customer', title: 'Customer', body: 'Hire verified pros', photo: 'onb.customer', icon: 'person-outline' },
            { v: 'pro', title: 'Artisan', body: 'Get jobs, get paid', photo: 'onb.artisan', icon: 'construct-outline' },
          ] as const).map((o, i) => {
            const on = side === o.v && choice !== 'rider';
            return (
              <FadeIn key={o.v} delay={i * 80} style={{ flex: 1 }}>
                <PressScale onPress={() => pick(o.v)} label={o.title} style={{ borderRadius: radius.xl, overflow: 'hidden', borderWidth: 2.5, borderColor: on ? c.primary : 'transparent' }}>
                  <Photo k={o.photo} focus={o.v === 'pro' ? '35% 30%' : undefined} icon={o.icon} tint={o.v === 'customer' ? 'sky' : 'deep'} style={{ height: 150 }} />
                  <View style={{ padding: space.md, backgroundColor: on ? c.primarySoft : c.card }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Txt v="h3">{o.title}</Txt>
                      <Icon name={on ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={on ? c.primary : c.textMuted} />
                    </Row>
                    <Txt v="small" muted>
                      {o.body}
                    </Txt>
                  </View>
                </PressScale>
              </FadeIn>
            );
          })}
        </Row>

        <Txt v="h3" style={{ marginTop: space.xl, marginBottom: space.md }}>
          {side === 'customer' ? 'Account type' : 'You are'}
        </Txt>
        <Row gap={space.sm}>
          {(side === 'customer' ? CUSTOMER_KINDS : PRO_KINDS).map((k) => {
            const on = side === 'customer' ? customerKind === k.value && choice === 'customer' : choice === k.value;
            return (
              <PressScale
                key={k.value}
                onPress={() => (side === 'customer' ? (setCustomerKind(k.value as 'personal' | 'family'), setChoice('customer')) : setChoice(k.value as ArtisanAccountType))}
                label={k.title}
                style={{ flex: 1, alignItems: 'center', paddingVertical: space.lg, paddingHorizontal: space.sm, borderRadius: radius.lg, borderWidth: 1.5, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.card }}
              >
                <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.tints[k.tint].bg, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={k.icon} size={22} color={c.tints[k.tint].fg} />
                </View>
                <Txt v="bodyStrong" style={{ marginTop: space.sm }}>
                  {k.title}
                </Txt>
                <Txt v="tiny" muted center>
                  {k.body}
                </Txt>
              </PressScale>
            );
          })}
        </Row>
        <Row gap={6} style={{ marginTop: space.lg }}>
          <Icon name={side === 'customer' ? 'happy-outline' : 'shield-checkmark-outline'} size={14} color={c.textMuted} />
          <Txt v="small" muted style={{ flex: 1 }}>
            {side === 'customer' ? 'No ID card. A live face check when you join.' : 'Face check and proof of work to start. Your ID after your first job.'}
          </Txt>
        </Row>
        <Pressable onPress={() => setChoice(choice === 'rider' ? (side === 'customer' ? 'customer' : 'individual') : 'rider')} accessibilityRole="button" style={{ marginTop: space.xl, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name={choice === 'rider' ? 'checkmark-circle' : 'bicycle-outline'} size={16} color={c.primary} />
          <Txt v="small" color={c.primary} style={{ fontWeight: '600' }}>
            {choice === 'rider' ? 'Joining as a delivery rider' : 'Want to deliver orders? Join as a rider'}
          </Txt>
        </Pressable>
      </Screen>
    );
  }

  if (stage !== 'details') {
    const isPhone = stage === 'phone_code';
    return (
      <Screen title={isPhone ? 'Confirm your phone' : 'Confirm your email'} footer={<Button title="Confirm" onPress={() => (code === sent ? (setError(null), isPhone ? next('phone_code') : create()) : setError('That code is not correct.'))} />}>
        <Steps current={isPhone ? 0 : 1} steps={['Phone', 'Email', 'Verification', 'Account opens']} />
        <Spacer />
        <Banner tone="info" icon={isPhone ? 'chatbox-ellipses-outline' : 'mail-outline'} title={isPhone ? 'Simulated SMS (Termii)' : 'Simulated email (Resend)'} body={`Your Sleek code is ${sent}.`} />
        <Field label={isPhone ? `Code sent to ${phone}` : `Code sent to ${email}`} value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="••••••" error={error} />
        <Button variant="ghost" title="Back" onPress={() => setStage('details')} />
      </Screen>
    );
  }

  return (
    <Screen title="Your details" subtitle={choice === 'customer' ? (customerKind === 'family' ? 'Family account' : 'Personal account') : TITLE[choice]} footer={<Button title="Continue" onPress={submit} />}>
      <Banner tone="primary" icon="shield-checkmark-outline" body={CHECKS[choice]} />
      <Button small variant="ghost" title="Change account type" onPress={() => setStage('type')} />
      <Spacer />
      <Field label={choice === 'customer' ? 'Full name' : 'Full name (exactly as on your ID)'} value={name} onChangeText={setName} placeholder="e.g. Amaka Johnson" autoCapitalize="words" />
      <Txt v="small" style={{ fontWeight: '600', marginBottom: 6 }}>
        Date of birth
      </Txt>
      <Row gap={space.sm}>
        <View style={{ flex: 1 }}>
          <Select placeholder="Day" title="Day" options={Array.from({ length: 31 }, (_, i) => String(i + 1))} value={dob.d} onChange={(d) => setDob({ ...dob, d })} />
        </View>
        <View style={{ flex: 1.4 }}>
          <Select placeholder="Month" title="Month" options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} value={dob.m} onChange={(m) => setDob({ ...dob, m })} />
        </View>
        <View style={{ flex: 1.1 }}>
          <Select placeholder="Year" title="Year" options={Array.from({ length: 90 }, (_, i) => String(new Date().getFullYear() - MIN_PRO_AGE - i))} value={dob.y} onChange={(y) => setDob({ ...dob, y })} />
        </View>
      </Row>
      <Txt v="small" muted style={{ marginTop: -6, marginBottom: space.md }}>
        {choice === 'customer' ? `You must be ${MIN_PRO_AGE} or over to use Sleek.` : `You must be ${MIN_PRO_AGE} or over to use Sleek. If you’re under 18, your parent or guardian is your guarantor and some limits apply.`}
      </Txt>
      {choice === 'customer' && isMinor({ dateOfBirth }) ? (
        <View style={{ marginBottom: space.md }}>
          <Banner tone="info" icon="people-outline" title="You’re under 18" body="Add your parent or guardian. They must agree to you using Sleek, and we’ll text them to let them know. When a professional comes to your home, an adult should be there too." />
          <Spacer h={8} />
          <Field label="Parent or guardian’s full name" value={guardianName} onChangeText={setGuardianName} autoCapitalize="words" />
          <Field label="Parent or guardian’s phone number" value={guardianPhone} onChangeText={setGuardianPhone} keyboardType="phone-pad" placeholder="0803 123 4567" />
          <Pressable onPress={() => setGuardianOk(!guardianOk)} accessibilityRole="checkbox" accessibilityState={{ checked: guardianOk }} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
            <Icon name={guardianOk ? 'checkbox' : 'square-outline'} size={22} color={guardianOk ? c.primary : c.textMuted} />
            <Txt v="small" style={{ flex: 1 }}>
              My parent or guardian knows about this account and agrees to me using Sleek.
            </Txt>
          </Pressable>
        </View>
      ) : null}
      {needsBusiness ? <Field label={choice === 'team' ? 'Team name (optional)' : 'Agency or company name'} value={business} onChangeText={setBusiness} placeholder={choice === 'team' ? 'e.g. BrightClean Team' : 'e.g. BuildPro Services Ltd'} hint={choice === 'agency' ? undefined : 'You don’t need a registered business. Leave it empty to use your own name.'} /> : null}
      {!phoneKnown ? <Field label="Phone number" value={phone} onChangeText={setPhone} placeholder="0803 123 4567" keyboardType="phone-pad" hint="We send a code to confirm it." /> : null}
      {!emailKnown ? <Field label={pro ? 'Email' : 'Email (optional)'} value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" /> : null}
      <LocationSelect city={city} area={area} onChange={(v) => { setCity(v.city); setArea(v.area); }} />
      <Field label="Referral code (optional)" value={referral} onChangeText={(t) => setReferral(t.toUpperCase())} placeholder="e.g. AMAKA1234" autoCapitalize="characters" />

      <Txt v="h3" style={{ marginTop: space.sm }}>
        Policies
      </Txt>
      <Txt v="small" muted style={{ marginBottom: space.sm }}>
        Read each one. They cover the rules for everyone, your data, Sleek Protect Pay, fees and the penalties for lateness, no-shows and breaking the rules.
      </Txt>
      {required.map((id) => {
        const on = !!agreed[id];
        return (
          <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 8 }}>
            <Pressable onPress={() => setAgreed({ ...agreed, [id]: !on })} accessibilityRole="checkbox" accessibilityState={{ checked: on }} hitSlop={8}>
              <Icon name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? c.primary : c.textMuted} />
            </Pressable>
            <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap' }}>
              <Txt>I agree to the </Txt>
              <Pressable onPress={() => router.push({ pathname: '/policies/[id]', params: { id } })} accessibilityRole="link">
                <Txt color={c.primary} style={{ fontWeight: '700' }}>
                  {policy(id).title}
                </Txt>
              </Pressable>
            </View>
          </View>
        );
      })}
      {error ? (
        <Txt v="small" color={c.danger} style={{ marginTop: 6 }}>
          {error}
        </Txt>
      ) : null}
    </Screen>
  );
}
