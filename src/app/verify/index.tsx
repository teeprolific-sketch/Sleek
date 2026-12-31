import { router, useLocalSearchParams } from 'expo-router';
import { WhyRule } from '../../components/WhyRule';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Select } from '../../components/Select';
import { Banner, Button, Card, Chip, Field, Icon, ListItem, Pill, Row, Screen, Section, Steps, Txt } from '../../components/ui';
import { relatedToAll } from '../../domain/tradeSearch';
import { guarantorStage, hoursLeft, linkExpired } from '../../domain/guarantor';
import { idSummary } from '../../domain/idDocuments';
import type { Guarantor } from '../../domain/types';
import { DEMO_CAPTURE } from '../../utils/demo';
import { CATEGORIES, category } from '../../data/categories';
import { identityVerified } from '../../domain/trust';
import type { SkillVerification } from '../../domain/types';
import { isMinor } from '../../domain/age';
import { nextIdentityStep, reviewHoursLeft, SKILL_STATUS_LABEL } from '../../domain/verification';
import { useMyArtisan, useMyCourier, useMySeller, useStore } from '../../store';
import { allDone, artisanSteps, courierSteps, proGateOf, sellerSteps, workBlockers, type Step } from '../../domain/activation';
import { todoList } from '../../domain/starter';
import { confirmAction, showMessage } from '../../components/domain';
import { space, useTheme } from '../../theme';

const OTHER = '__other';

const TONE: Record<SkillVerification['status'], 'success' | 'warning' | 'danger' | 'info' | 'neutral'> = {
  approved: 'success',
  in_review: 'warning',
  submitted: 'info',
  rejected: 'danger',
  needs_more: 'warning',
  not_started: 'neutral',
};

/** Verification hub for the account owner, or for a team worker (?workerId=). */
export default function VerifyHub() {
  const { c } = useTheme();
  const { workerId } = useLocalSearchParams<{ workerId?: string }>();
  const me = useMyArtisan();
  const jobs = useStore((s) => s.jobs);
  const chooseTrades = useStore((s) => s.chooseTrades);
  const removeTrade = useStore((s) => s.removeTrade);
  const seller = useMySeller();
  const courier = useMyCourier();

  const worker = me?.workers.find((w) => w.id === workerId);
  const identity = worker?.identity ?? me?.identity;
  const skills = worker?.skills ?? me?.skills ?? [];
  const minor = !worker && isMinor(me);
  const tradeOptions = useMemo(
    () => [
      ...CATEGORIES.filter((x) => !skills.some((s) => s.categoryId === x.id) && !(minor && x.risk === 'high'))
        .map((x) => ({ value: x.id, label: x.name, group: x.group, icon: x.icon, hint: x.risk === 'high' ? 'High-risk: certificate may be needed' : undefined }))
        .sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label)),
      // Not on the list: the artisan describes it, Sleek reviews and approves it, then it goes live.
      { value: OTHER, label: 'Other: my trade isn’t listed', group: 'Other', icon: 'add-circle-outline', hint: 'Tell us your trade. Sleek reviews it.', always: true },
    ],
    [skills, minor],
  );
  const requests = useStore((s) => s.tradeRequests).filter((r) => r.artisanId === me?.id && r.workerId === workerId && r.status !== 'approved');
  if (seller) return <SellerVerify />;
  if (courier) return <RiderVerify />;
  if (!me || !identity) return null;
  const liveSkills = [...me.skills, ...me.workers.flatMap((w) => w.skills)].filter((k) => k.status === 'approved').length;
  const faced = identity.liveness === 'passed';
  const idDone = identity.nin === 'passed' && identity.faceMatch === 'passed';
  const verified = identityVerified(identity);
  const gate = proGateOf(me, jobs);
  const who = worker ? worker.name : 'you';
  const wq = workerId ? { workerId } : {};
  const addTrade = (id: string) => {
    if (id === OTHER) return router.push({ pathname: '/verify/other', params: wq });
    const r = chooseTrades([id], workerId);
    if (!r.ok) showMessage('Not added', r.error);
  };

  return (
    <Screen title={worker ? `Verify ${worker.name}` : 'Verification'} subtitle={worker ? undefined : 'Face check and proof of work to start. Your ID after your first job.'} back={!!worker || !!me.activatedAt}>
      {!worker ? (
        <Row gap={space.md} style={{ marginBottom: space.sm }}>
          <WhyRule id="verification" label="Why these checks?" />
          <WhyRule id="reviewFirst" label="Why wait for a review?" />
        </Row>
      ) : null}
      {!worker && me.activatedAt && !gate.verified ? (
        <View style={{ marginBottom: space.md }}>
          <Banner
            tone={gate.left === 0 ? 'warning' : 'primary'}
            icon={gate.left === 0 ? 'lock-closed-outline' : 'rocket-outline'}
            title={gate.left === 0 ? 'Next: your ID check' : 'You can take your first job'}
            body={gate.left === 0 ? `Finish these to take more jobs or list on Sleek Services, and to get the Sleek Verified badge: ${todoList(gate.todo)}.` : `After that: ${todoList(gate.todo)}. Listing on Sleek Services needs your ID first.`}
          />
        </View>
      ) : null}
      {!worker ? <Checklist steps={artisanSteps(me)} active={!!me.activatedAt} kind="artisan" blockers={workBlockers(me)} /> : null}
      {!worker && me.activatedAt && gate.verified ? (
        <View style={{ marginBottom: space.md }}>
          <Banner tone="success" icon="shield-checkmark" title="You’re Sleek Verified" body={`${liveSkills} approved skill${liveSkills === 1 ? '' : 's'}. Customers can book you now.`} action="Go to dashboard" onAction={() => router.replace('/dashboard')} />
        </View>
      ) : null}
      <Section title="1. Live face check">
        <Card>
          {faced ? (
            <Banner tone="success" title="Face checked" body={idDone ? `Matched to your ID: ${Math.round((identity.faceMatchScore ?? 0) * 100)}%` : 'Your ID is matched to this face when you add it.'} />
          ) : (
            <>
              <Txt v="small" muted>
                A few random movements and two questions you answer out loud. About a minute, in the app or on the web.
              </Txt>
              <Button style={{ marginTop: space.md }} title="Start face check" icon="scan-outline" onPress={() => router.push({ pathname: '/verify/liveness', params: wq })} />
            </>
          )}
          {identity.liveness === 'failed' || identity.faceMatch === 'failed' ? (
            <Txt v="small" color={c.danger} style={{ marginTop: 8 }}>
              A previous attempt failed. You can try again. Repeated failures are reviewed by the Trust team.
            </Txt>
          ) : null}
        </Card>
      </Section>

      <Section title={`2. ${worker ? 'Their' : 'Your'} trades`}>
        <Txt v="small" muted style={{ marginBottom: space.sm }}>
          {worker ? 'Choose their trades, then send a video of them at work for each.' : 'Choose what you do, then send a video of you at work for each one, face showing. The Sleek team reviews it within 24 hours. You can take jobs once it’s approved.'}
        </Txt>
        {requests.map((r) => (
          <Card key={r.id} style={{ marginBottom: space.sm }}>
            <Row gap={space.md}>
              <Icon name="add-circle-outline" color={c.primary} />
              <View style={{ flex: 1 }}>
                <Txt v="bodyStrong">{r.name}</Txt>
                <Txt v="small" muted>
                  {r.status === 'rejected' ? r.reviewerNote ?? 'Not added.' : 'New trade · Sleek is checking it. Once approved, it goes live and you’re verified for it.'}
                </Txt>
              </View>
              <Pill label={r.status === 'rejected' ? 'Not added' : 'In review'} tone={r.status === 'rejected' ? 'danger' : 'warning'} />
            </Row>
          </Card>
        ))}
        {skills.length ? (
          skills.map((s) => {
            const cat = category(s.categoryId);
            const redo = s.status === 'rejected' || s.status === 'needs_more';
            return (
              <Card key={s.categoryId} style={{ marginBottom: space.sm }}>
                <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
                  <Icon name={cat.icon} color={c.primary} />
                  <View style={{ flex: 1 }}>
                    <Txt v="bodyStrong" style={{ paddingRight: 28 }}>
                      {cat.name}
                    </Txt>
                    <View style={{ alignSelf: 'flex-start', marginVertical: 4 }}>
                      <Pill label={s.status === 'not_started' ? 'Proof needed' : SKILL_STATUS_LABEL[s.status]} tone={TONE[s.status]} />
                    </View>
                    {s.reviewerNote ? (
                      <Txt v="small" muted>
                        {s.reviewerNote}
                      </Txt>
                    ) : s.status === 'approved' ? (
                      <Txt v="small" muted>
                        Approved by the Sleek team{s.reviewedBy ? ` (${s.reviewedBy})` : ''} · shows on your profile
                      </Txt>
                    ) : s.status === 'in_review' ? (
                      <Txt v="small" muted>
                        The Sleek team is reviewing your video. {s.submittedAt ? (reviewHoursLeft(s.submittedAt) > 0 ? `Decision within ${reviewHoursLeft(s.submittedAt)} hours.` : 'Decision due now.') : 'Decision within 24 hours.'}
                      </Txt>
                    ) : s.status === 'not_started' ? (
                      <Txt v="small" muted>
                        {`A video of ${who} doing this work, face showing. Needed before the first job.`}
                      </Txt>
                    ) : null}
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${cat.name}`}
                    hitSlop={10}
                    onPress={() =>
                      confirmAction(
                        `Remove ${cat.name}?`,
                        s.status === 'approved'
                          ? 'It comes off your profile. You can add it again later, but you’ll need to send a new video.'
                          : s.status === 'in_review'
                            ? 'Your video for it won’t be reviewed. You can add it again later.'
                            : 'You can add it again later.',
                        'Remove',
                        () => {
                          const r = removeTrade(s.categoryId, workerId);
                          if (!r.ok) showMessage('Not removed', r.error);
                        },
                        true,
                      )
                    }
                    style={{ position: 'absolute', top: -4, right: -4, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface }}
                  >
                    <Icon name="close" size={18} color={c.textMuted} />
                  </Pressable>
                </Row>
                {s.status === 'not_started' ? <Button small variant="secondary" icon="videocam-outline" title="Add a video of this work" style={{ marginTop: space.md }} disabled={!faced} onPress={() => router.push({ pathname: '/verify/skill', params: { categoryId: s.categoryId, ...wq } })} /> : null}
                {redo ? <Button small variant="secondary" title="See what to fix & re-submit" style={{ marginTop: space.md }} onPress={() => router.push({ pathname: '/verify/resubmit', params: { categoryId: s.categoryId, ...wq } })} /> : null}
                {cat.risk === 'high' && s.status === 'in_review' && !s.certificate ? <Button small variant="ghost" title="Add certificate photo" style={{ marginTop: space.sm }} onPress={() => router.push({ pathname: '/verify/resubmit', params: { categoryId: s.categoryId, ...wq } })} /> : null}
              </Card>
            );
          })
        ) : (
          <Card tone="soft">
            <Txt muted>No trades yet. Choose your first below.</Txt>
          </Card>
        )}
        {skills.length ? <AlsoDo have={skills.map((k) => k.categoryId)} minor={minor} workerId={workerId} /> : null}
        <View style={{ marginTop: space.sm }}>
          {minor ? <Banner tone="info" icon="information-circle-outline" body="You’re under 18, so high-risk trades (for example electrical, gas, roofing, security and driving) aren’t available yet. You can work between 7am and 7pm." /> : null}
          <Select label="Add a trade" placeholder={`Choose a trade (${tradeOptions.length - 1} available)`} title="Choose a trade" options={tradeOptions} value="" searchable onChange={addTrade} />
          <Pressable onPress={() => router.push({ pathname: '/verify/other', params: wq })} accessibilityRole="button" hitSlop={6} style={{ marginTop: 6 }}>
            <Txt v="small" color={c.primary} style={{ fontWeight: '600' }}>
              Can’t find your trade? Tap Other
            </Txt>
          </Pressable>
        </View>
      </Section>

      <Section title={`3. ID check${worker ? '' : ' · after your first job'}`}>
        <Card>
          {idDone ? (
            <Banner tone="success" title="ID verified" body={`${idSummary(identity.idType, identity.ninLast4)} · matched to your face`} />
          ) : identity.nin === 'passed' ? (
            <>
              <Txt v="small" muted>
                Your ID is checked. Do the face check again so we can match it.
              </Txt>
              <Button style={{ marginTop: space.md }} title="Start face check" icon="scan-outline" onPress={() => router.push({ pathname: '/verify/liveness', params: wq })} />
            </>
          ) : (
            <>
              <Txt v="small" muted>
                NIN, passport, driver’s licence or voter’s card, plus a photo of the card. We match it to your face check.
              </Txt>
              <Button style={{ marginTop: space.md }} variant={faced ? 'primary' : 'secondary'} title="Verify your ID" icon="id-card-outline" disabled={!faced} onPress={() => router.push({ pathname: '/verify/nin', params: wq })} />
              {!faced ? (
                <Txt v="tiny" muted style={{ marginTop: 6 }}>
                  Do the face check first.
                </Txt>
              ) : null}
            </>
          )}
          {identity.nin === 'failed' ? (
            <Txt v="small" color={c.danger} style={{ marginTop: 8 }}>
              A previous ID check failed. You can try again. Repeated failures are reviewed by the Trust team.
            </Txt>
          ) : null}
        </Card>
      </Section>

      {!worker ? <GuarantorSection guarantor={me.guarantor} n={4} /> : null}
      {!worker && me.accountType !== 'individual' ? (
        <Section title={me.accountType === 'team' ? '5. Team details' : '5. Business registration (CAC)'}>
          <Card>
            <Txt v="small" muted>
              {me.business?.completedOnboarding
                ? `${me.business.cacNumber ? `CAC ${me.business.cacNumber} · ` : me.business.cacPending ? 'Not registered yet: flagged for review · ' : ''}areas: ${me.business.serviceAreas.join(', ')}`
                : me.accountType === 'team'
                  ? 'Add your service areas and team size. Teams don’t need CAC registration: every worker goes through full verification instead.'
                  : 'Add your CAC number, service areas and team size.'}
            </Txt>
            <Button small style={{ marginTop: space.sm }} variant={me.business?.completedOnboarding ? 'ghost' : 'primary'} title={me.business?.completedOnboarding ? 'Edit business details' : 'Add business details'} onPress={() => router.push('/onboarding-business')} />
          </Card>
        </Section>
      ) : null}

      {!worker && me.accountType !== 'individual' ? (
        <Section title="6. Your workers">
          <Txt v="small" muted style={{ marginBottom: space.sm }}>
            Every worker on your {me.accountType} must pass the same identity and skill checks before they can be assigned jobs.
          </Txt>
          <Button variant="ghost" title="Manage workers" icon="people-outline" onPress={() => router.push('/team')} />
        </Section>
      ) : null}
      <View style={{ marginTop: space.xl }}>
        <Banner tone="primary" icon="lock-closed" body="Your ID, ID photo and face data are encrypted, sent only to our licensed verification partner and the Sleek team, and never shown to customers. Sleek keeps only the results." />
      </View>
    </Screen>
  );
}

/**
 * "Can you also do these?": the closest trades to the ones they chose (cleaning → office
 * cleaning, move-out cleaning…). They tick only what they really do; each one then needs
 * its own proof-of-work video, face matching their live face check.
 */
function AlsoDo({ have, minor, workerId }: { have: string[]; minor: boolean; workerId?: string }) {
  const { c } = useTheme();
  const chooseTrades = useStore((s) => s.chooseTrades);
  const [picked, setPicked] = useState<string[]>([]);
  const options = useMemo(() => relatedToAll(have, 15).filter((id) => !(minor && category(id).risk === 'high')), [have, minor]);
  if (!options.length) return null;
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 10 ? p : [...p, id]));
  const add = () => {
    const r = chooseTrades(picked, workerId);
    if (!r.ok) return showMessage('Not added', r.error);
    setPicked([]);
  };
  return (
    <Card style={{ marginTop: space.sm }}>
      <Row gap={8}>
        <Icon name="git-branch-outline" size={18} color={c.primary} />
        <Txt v="bodyStrong" style={{ flex: 1 }}>
          Can {workerId ? 'they' : 'you'} also do these?
        </Txt>
      </Row>
      <Txt v="small" muted style={{ marginTop: 4 }}>
        Close to what {workerId ? 'they do' : 'you do'}. Tick only the ones {workerId ? 'they' : 'you'} really do: each needs its own video, face showing.
      </Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: space.md }}>
        {options.map((id) => (
          <Chip key={id} label={category(id).name} icon={picked.includes(id) ? 'checkmark' : undefined} selected={picked.includes(id)} onPress={() => toggle(id)} />
        ))}
      </View>
      {picked.length ? <Button style={{ marginTop: space.md }} icon="add" title={`Add ${picked.length} trade${picked.length === 1 ? '' : 's'}`} onPress={add} /> : null}
    </Card>
  );
}

/** Sleek Services sellers verify their identity only; the store opens the moment it passes. */
function SellerVerify() {
  const seller = useMySeller()!;
  const identity = seller.identity;
  const step = nextIdentityStep(identity);
  const verified = identityVerified(identity);
  return (
    <Screen title="Verification" subtitle="Every check must pass before your store opens" back={!!seller.activatedAt}>
      <Checklist steps={sellerSteps(seller)} active={!!seller.activatedAt} kind="seller" blockers={workBlockers(seller)} />
      <Section title="1. Identity">
      <Card>
        <Steps current={{ liveness: 0, nin: 1, face_match: 2, done: 3 }[step]} steps={ID_STEPS} />
        {verified ? (
          <View style={{ marginTop: space.md }}>
            <Banner tone="success" icon="checkmark-circle" title="Identity verified" body={`Face match ${Math.round((identity.faceMatchScore ?? 0) * 100)}% · ${idSummary(identity.idType, identity.ninLast4)}.`} />
          </View>
        ) : (
          <Button style={{ marginTop: space.md }} title={step === 'nin' ? 'Verify your ID' : 'Start face check'} icon={step === 'nin' ? 'id-card-outline' : 'scan-outline'} onPress={() => router.push(step === 'nin' ? '/verify/nin' : '/verify/liveness')} />
        )}
      </Card>
      </Section>
      <GuarantorSection guarantor={seller.guarantor} n={2} />
      <SellerCac />
      <View style={{ marginTop: space.lg }}>
        <Banner tone="primary" icon="lock-closed" body="Your ID and face data go only to our licensed verification partner and the Sleek team. One ID can open only one Sleek account." />
      </View>
    </Screen>
  );
}

/** The onboarding checklist, the button that opens the account, and what's still needed before work. */
function Checklist({ steps, active, kind, blockers }: { steps: Step[]; active: boolean; kind: 'artisan' | 'seller' | 'rider'; blockers: string[] }) {
  const { c } = useTheme();
  const activate = useStore((s) => s.activateAccount);
  const demoReview = useStore((s) => s.demoSleekReview);
  const ready = allDone(steps);
  const open = steps.filter((st) => !st.beforeJobs);
  const beforeWork = steps.filter((st) => st.beforeJobs);
  const work = kind === 'seller' ? 'sell' : kind === 'rider' ? 'deliver' : 'receive jobs';
  const row = (st: Step, i: number) => (
    <Row key={`${st.key}${i}`} gap={8}>
      <Icon name={st.done ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={st.done ? c.success : c.textMuted} />
      <View style={{ flex: 1 }}>
        <Txt v="small">{st.label}</Txt>
        {st.note ? (
          <Txt v="tiny" muted>
            {st.note}
          </Txt>
        ) : null}
      </View>
    </Row>
  );
  return (
    <Card style={{ marginBottom: space.md, borderColor: active && !blockers.length ? c.success : ready ? c.primary : c.border, borderWidth: 1.5 }}>
      <Txt v="bodyStrong">{active ? (kind === 'seller' ? 'Your store is open' : 'Your account is open') : kind === 'artisan' ? 'Before your first job' : `Before your ${kind === 'seller' ? 'store' : 'account'} opens`}</Txt>
      <View style={{ marginTop: space.sm, gap: 6 }}>{open.map(row)}</View>
      <Txt v="bodyStrong" style={{ marginTop: space.md }}>
        {kind === 'artisan' ? 'After your first job or listing' : `Before you can ${work}`}
      </Txt>
      <Txt v="tiny" muted>
        Checked by the Sleek team, within 24 hours.
      </Txt>
      <View style={{ marginTop: space.sm, gap: 6 }}>{beforeWork.map(row)}</View>
      {!active ? (
        <Button
          style={{ marginTop: space.md }}
          title={ready ? (kind === 'seller' ? 'Open my store' : 'Open my account') : 'Finish the steps below'}
          icon={ready ? 'rocket-outline' : undefined}
          disabled={!ready}
          onPress={() => {
            const r = activate();
            if (!r.ok) return showMessage('Not yet', r.error);
            const rest = blockers.filter((b) => b !== 'Finish verification');
            showMessage(
              kind === 'seller' ? 'Your store is open' : 'Your account is open',
              !rest.length ? 'Every check passed. We’ve emailed you a confirmation.' : kind === 'artisan' ? 'Go online to take your first job. After that, your ID check and the rest. We’ll remind you.' : `You can set everything up now. You can ${work} once the Sleek team has approved: ${rest.join('; ').toLowerCase()}.`,
            );
            router.replace(kind === 'artisan' ? '/dashboard' : kind === 'seller' ? '/seller' : '/rider');
          }}
        />
      ) : null}
      {DEMO_CAPTURE && blockers.some((b) => /review|reviewing/i.test(b)) ? (
        <Button
          small
          variant="ghost"
          style={{ marginTop: space.sm }}
          icon="flask-outline"
          title="Demo: approve as the Sleek team"
          onPress={() => {
            const r = demoReview();
            showMessage(r.ok ? 'Approved (demo)' : 'Nothing to review', r.ok ? `The Sleek team approved: ${r.value}.` : r.error);
          }}
        />
      ) : null}
    </Card>
  );
}

const ID_STEPS = ['Live face check (random movements and questions)', 'ID check with the issuing authority, plus a photo of the physical card', 'ID photo matched to your face'];

function GuarantorSection({ guarantor, n }: { guarantor?: Guarantor; n: number }) {
  const { c } = useTheme();
  const resend = useStore((s) => s.sendGuarantorLink);
  const stage = guarantorStage(guarantor);
  const phase2 = guarantor?.status === 'confirmed';
  const expired = !!guarantor && linkExpired(guarantor);
  return (
    <Section title={`${n}. Guarantor`}>
      <Card>
        {!guarantor || guarantor.status !== 'confirmed' ? (
          <>
            <Txt v="small" muted>
              {guarantor ? `${guarantor.name} hasn’t confirmed the SMS code yet.` : 'Someone who has known you for at least a year vouches for you. First they confirm a code by SMS, then they complete a short live check from a private link.'}
            </Txt>
            <Button small style={{ marginTop: space.sm }} title={guarantor ? 'Finish the SMS code step' : 'Add a guarantor'} icon="people-outline" onPress={() => router.push('/verify/guarantor')} />
          </>
        ) : (
          <>
            <Row gap={8}>
              <Icon name="checkmark-circle" size={18} color={c.success} />
              <Txt v="small" style={{ flex: 1 }}>
                {guarantor.name} · {guarantor.relationship} · SMS code confirmed
              </Txt>
            </Row>
            <Row gap={8} style={{ marginTop: 6 }}>
              <Icon name={guarantor.check === 'verified' ? 'checkmark-circle' : 'time-outline'} size={18} color={guarantor.check === 'verified' ? c.success : guarantor.check === 'rejected' || expired ? c.danger : c.warning} />
              <Txt v="small" style={{ flex: 1 }}>
                Live check: {stage.label}
              </Txt>
            </Row>
            {guarantor.reviewNote && guarantor.check === 'rejected' ? (
              <Txt v="small" color={c.danger} style={{ marginTop: 6 }}>
                Reason: {guarantor.reviewNote}
              </Txt>
            ) : null}
            {guarantor.check === 'link_sent' && !expired ? (
              <Txt v="tiny" muted style={{ marginTop: 6 }}>
                We texted {guarantor.name.split(' ')[0]} a private link. On camera they say their full name, their occupation and answer one random question, then photograph their own ID card or passport. It expires in {hoursLeft(guarantor)} hours.
              </Txt>
            ) : null}
            {phase2 && guarantor.check !== 'verified' && guarantor.check !== 'submitted' ? (
              <Row gap={8} style={{ marginTop: space.sm }} wrap>
                <Button small variant={expired || guarantor.check === 'rejected' ? 'primary' : 'ghost'} full={false} title={guarantor.check === 'link_sent' && !expired ? 'Resend link' : 'Send a new link'} icon="send-outline" onPress={() => { const r = resend(); showMessage(r.ok ? 'Link sent' : 'Not sent', r.ok ? `A new link went to ${guarantor.name.split(' ')[0]}. It lasts 48 hours.` : r.error); }} />
                <Button small variant="ghost" full={false} title="Change guarantor" onPress={() => router.push('/verify/guarantor')} />
              </Row>
            ) : null}
            {DEMO_CAPTURE && guarantor.check === 'link_sent' && guarantor.link && !expired ? (
              <View style={{ marginTop: space.sm }}>
                <Banner tone="info" icon="chatbox-ellipses-outline" title="Simulated SMS to your guarantor" body={`Sleek: ${guarantor.name.split(' ')[0]}, please complete your guarantor check (48 hours): sleek.app/g/${guarantor.link.token}`} action="Open the guarantor’s link (demo)" onAction={() => router.push({ pathname: '/g/[token]', params: { token: guarantor.link!.token } })} />
              </View>
            ) : null}
          </>
        )}
      </Card>
    </Section>
  );
}

function SellerCac() {
  const seller = useMySeller()!;
  const setReg = useStore((s) => s.setBusinessRegistration);
  const [cac, setCac] = useState(seller.cacNumber ?? '');
  const [error, setError] = useState<string | null>(null);
  return (
    <Section title="Business registration (optional)">
      <Card>
        <Txt v="small" muted style={{ marginBottom: space.sm }}>
          You don’t need a registered business to sell on Sleek, and your store isn’t flagged without one. If you have a CAC number, you can add it.
        </Txt>
        <Field label="CAC number (optional)" value={cac} onChangeText={setCac} placeholder="e.g. RC 1234567 or BN 1234567" autoCapitalize="characters" error={error} />
        {cac.trim() ? <Button small variant="ghost" title={seller.cacNumber ? 'Update' : 'Save'} onPress={() => { const r = setReg({ cacNumber: cac, notRegistered: false }); setError(r.ok ? null : r.error); if (r.ok) showMessage('Saved', 'CAC number checked.'); }} /> : null}
      </Card>
    </Section>
  );
}

/** Delivery partners: identity, guarantor and vehicle, then the account opens. */
function RiderVerify() {
  const me = useMyCourier()!;
  const setVehicle = useStore((s) => s.setVehicle);
  const backToAccount = useStore((s) => s.backToAccount);
  const [type, setType] = useState<'motorbike' | 'car' | 'van' | 'bicycle'>(me.vehicle?.type ?? 'motorbike');
  const [plate, setPlate] = useState(me.vehicle?.plate ?? '');
  const [licence, setLicence] = useState(me.vehicle?.licence ?? '');
  const [error, setError] = useState<string | null>(null);
  const identity = me.identity;
  const step = nextIdentityStep(identity);
  const verified = identityVerified(identity);
  return (
    <Screen title="Verification" subtitle="Every check must pass before you can deliver" back={!!me.activatedAt}>
      {me.ownerId && !me.activatedAt ? (
        <Button
          variant="ghost"
          icon="arrow-back"
          title="Back to my Sleek account"
          onPress={() => {
            backToAccount();
            router.replace('/');
          }}
        />
      ) : null}
      <Checklist steps={courierSteps(me)} active={!!me.activatedAt} kind="rider" blockers={workBlockers(me)} />
      <Section title="1. Identity">
        <Card>
          <Steps current={{ liveness: 0, nin: 1, face_match: 2, done: 3 }[step]} steps={ID_STEPS} />
          {verified ? <View style={{ marginTop: space.md }}><Banner tone="success" icon="checkmark-circle" title="Identity verified" body={`${idSummary(identity.idType, identity.ninLast4)}.`} /></View> : <Button style={{ marginTop: space.md }} title={step === 'nin' ? 'Verify your ID' : 'Start face check'} icon={step === 'nin' ? 'id-card-outline' : 'scan-outline'} onPress={() => router.push(step === 'nin' ? '/verify/nin' : '/verify/liveness')} />}
        </Card>
      </Section>
      <GuarantorSection guarantor={me.guarantor} n={2} />
      <Section title="3. Vehicle">
        <Card>
          <Select label="Vehicle type" options={[{ value: 'motorbike', label: 'Motorbike' }, { value: 'car', label: 'Car' }, { value: 'van', label: 'Van' }, { value: 'bicycle', label: 'Bicycle' }]} value={type} onChange={setType} />
          {type !== 'bicycle' ? (
            <>
              <Field label="Plate number" value={plate} onChangeText={setPlate} placeholder="e.g. LSR 412 KJ" autoCapitalize="characters" />
              <Field label="Driver’s licence number" value={licence} onChangeText={setLicence} autoCapitalize="characters" error={error} />
            </>
          ) : null}
          <Button small title={me.vehicle ? 'Update vehicle' : 'Save vehicle'} onPress={() => { const r = setVehicle({ type, plate: type === 'bicycle' ? 'BICYCLE' : plate, licence: type === 'bicycle' ? 'N/A' : licence }); setError(r.ok ? null : r.error); if (r.ok) showMessage('Saved', 'Vehicle details checked.'); }} />
        </Card>
      </Section>
    </Screen>
  );
}
