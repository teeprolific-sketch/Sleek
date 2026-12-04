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
import { radius, space, useTheme } from '../../theme';

type Choice = 'customer' | ArtisanAccountType | 'seller' | 'rider';

const OPTIONS: { value: Choice; icon: string; title: string; body: string }[] = [
  { value: 'customer', icon: 'person-outline', title: 'Customer', body: 'Book verified artisans and pay safely through Sleek Protect Pay.' },
  { value: 'individual', icon: 'construct-outline', title: 'Individual artisan', body: 'Offer your verified skills and get paid through Sleek Protect Pay.' },
  { value: 'team', icon: 'people-outline', title: 'Team account', body: 'A small crew. Every worker is verified and has their own schedule.' },
  { value: 'agency', icon: 'business-outline', title: 'Agency / enterprise account', body: 'Many workers across trades. Assign jobs and manage calendars.' },
  { value: 'seller', icon: 'storefront-outline', title: 'Sleek Services', body: 'Sell or rent tools and materials, or deliver orders as a Sleek rider.' },
];

const CHECKS: Record<Choice, string> = {
  customer: 'Next: a quick ID check (NIN, passport, driver’s licence or voter’s card; name must match). Then you can book.',
  individual: 'Before you can receive jobs: your ID (any accepted type) with a photo of the card, liveness and face match, a guarantor (SMS code, then a live video and their ID), and a live skill video for each trade. The Sleek team reviews within 24 hours.',
  team: 'Before your team can receive jobs: your ID and face check, a guarantor (SMS code, then a live video and their ID), and verified workers with live skill videos reviewed by the Sleek team. You don’t need a registered business (CAC).',
  agency: 'Before you can receive jobs: a director’s ID and face check, a guarantor (SMS code, then a live video and their ID), your CAC registration, and verified workers with live skill videos reviewed by the Sleek team.',
  seller: 'Before you can sell: your ID and face check, and a guarantor (SMS code, then a live video and their ID). You don’t need a registered business (CAC). The Sleek team reviews within 24 hours.',
  rider: 'Before you can deliver: your ID and face check, a guarantor (SMS code, then a live video and their ID) and your vehicle, plate and driver’s licence. The Sleek team reviews within 24 hours.',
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
  const needsBusiness = choice === 'team' || choice === 'agency' || choice === 'seller';
  const required = policiesFor(choice);
  const phoneKnown = !!p.phone;
  const emailKnown = !!p.email;
  const digits = phone.replace(/\D/g, '');

  const validate = () => {
    if (name.trim().split(/\s+/).length < 2) return 'Enter your first and last name exactly as on your ID.';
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
    const services = choice === 'seller' || choice === 'rider';
    return (
      <Screen title="Create your account" subtitle={provider === 'phone' ? undefined : `Signed in with ${provider === 'google' ? 'Google' : provider === 'apple' ? 'Apple' : 'email'}`} footer={<Button title="Continue" onPress={() => setStage('details')} />}>
        <Txt v="h1">How will you use Sleek?</Txt>
        <Spacer />
        {OPTIONS.map((o) => {
          const active = o.value === 'seller' ? services : choice === o.value;
          return (
            <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ checked: active }} onPress={() => setChoice(o.value === 'seller' ? (services ? choice : 'seller') : o.value)} style={{ borderWidth: 1.5, borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primarySoft : c.card, borderRadius: radius.lg, padding: space.md, marginBottom: space.sm }}>
              <Row gap={space.md}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: active ? c.card : c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={o.icon} size={22} color={c.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt v="bodyStrong">{o.title}</Txt>
                  <Txt v="small" muted>
                    {o.body}
                  </Txt>
                </View>
                <Icon name={active ? 'radio-button-on' : 'ellipse-outline'} size={20} color={active ? c.primary : c.textMuted} />
              </Row>
              {o.value === 'seller' && services ? (
                <View style={{ marginTop: space.md }}>
                  <Select label="What will you do?" options={[{ value: 'seller', label: 'Sell or rent tools and materials', icon: 'storefront-outline' }, { value: 'rider', label: 'Deliver orders (rider or driver)', icon: 'bicycle-outline' }]} value={choice} onChange={(v) => setChoice(v as Choice)} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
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
    <Screen title="Your details" subtitle={OPTIONS.find((o) => o.value === choice)?.title ?? (choice === 'rider' ? 'Sleek Services delivery' : '')} footer={<Button title="Continue" onPress={submit} />}>
      <Banner tone="primary" icon="shield-checkmark-outline" body={CHECKS[choice]} />
      <Button small variant="ghost" title="Change account type" onPress={() => setStage('type')} />
      <Spacer />
      <Field label="Full name (exactly as on your ID)" value={name} onChangeText={setName} placeholder="e.g. Amaka Johnson" autoCapitalize="words" />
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
      {needsBusiness ? <Field label={choice === 'seller' ? 'Shop name (optional)' : choice === 'team' ? 'Team name (optional)' : 'Agency or company name'} value={business} onChangeText={setBusiness} placeholder={choice === 'seller' ? 'e.g. Ladipo Spares' : choice === 'team' ? 'e.g. BrightClean Team' : 'e.g. BuildPro Services Ltd'} hint={choice === 'agency' ? undefined : 'You don’t need a registered business. Leave it empty to use your own name.'} /> : null}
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
