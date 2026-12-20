import { router, useLocalSearchParams } from 'expo-router';
import { WhyRule } from '../../components/WhyRule';
import React, { useMemo, useRef, useState } from 'react';
import { FlatList, Image, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AddressConfirm } from '../../components/AddressConfirm';
import { confirmAction, JobStatusPill, showMessage } from '../../components/domain';
import { AutoReleaseCountdown, EscrowBadge, NetworkBanner } from '../../components/feedback';
import { SafetyButton } from '../../components/jobParts';
import { useT } from '../../i18n';
import { Banner, Button, Field, Icon, Row, Txt, toneColors } from '../../components/ui';
import { category } from '../../data/categories';
import { isLocationDisclosed } from '../../domain/escrow';
import { matchedTotal, matchMaterials } from '../../domain/materialsMatch';
import { moderateMessage } from '../../domain/moderation';
import { canAccept, latestPending, validateAmount } from '../../domain/pricePool';
import { PriceGuide } from '../../components/PriceGuide';
import { PriceCheckCard, PriceCheckPopup } from '../../components/PriceCheck';
import { ACCEPT_HOURS, bookingFeeOf, chatOpen, FEE_HELP, FEE_LABEL, kindLabel, tradeFees } from '../../domain/fees';
import { latestPending as latestFeeOffer, canAccept as canAcceptFee } from '../../domain/pricePool';
import { VoiceChip } from '../../components/VoiceNote';
import type { JobFee } from '../../domain/types';
import type { ChatMessage, Job } from '../../domain/types';
import { useJob, useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';
import { requestCapture } from '../../utils/captureBus';
import { naira, time, windowLabel } from '../../utils/format';

export default function Chat() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const allMessages = useStore((s) => s.messages);
  const session = useStore((s) => s.session);
  const artisan = useStore((s) => s.artisans.find((a) => a.id === job?.artisanId));
  const customer = useStore((s) => s.customers.find((x) => x.id === job?.customerId));
  const sendMessage = useStore((s) => s.sendMessage);
  const addIssuePhoto = useStore((s) => s.addIssuePhoto);
  const logCapture = useStore((s) => s.logCapture);
  const t = useT();
  const outboxAll = useStore((s) => s.outbox);
  const [text, setText] = useState('');
  const [blocked, setBlocked] = useState<string | null>(null);
  const [tools, setTools] = useState(false);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const messages = useMemo(
    () => [
      ...allMessages.filter((m) => m.jobId === id),
      ...outboxAll.filter((m) => m.jobId === id).map((m): ChatMessage & { queued?: boolean } => ({ id: m.id, jobId: m.jobId, from: m.from, kind: 'text', text: m.text, at: m.at, queued: true })),
    ],
    [allMessages, outboxAll, id],
  );
  const recentTextsBy = useStore((s) => s.recentTextsBy);
  const myParty = session.userId === job?.customerId ? 'customer' : 'artisan';
  const live = useMemo(() => (text.trim() ? moderateMessage(text, { recent: recentTextsBy(id, myParty) }) : null), [text, recentTextsBy, id, myParty]);
  const sendBlocked = !!live && !live.allowed;

  if (!job || !artisan || !customer) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg, padding: space.lg }}>
        <Txt>Chat not found.</Txt>
      </SafeAreaView>
    );
  }
  const party: 'customer' | 'artisan' = session.userId === job.customerId ? 'customer' : 'artisan';
  const other = party === 'customer' ? artisan.businessName ?? artisan.name : customer.name;
  const closed = ['completed', 'resolved', 'cancelled', 'declined'].includes(job.status);
  const disclosed = isLocationDisclosed(job);

  const send = () => {
    const res = sendMessage(job.id, text);
    if (!res.allowed) {
      if (res.warning) setBlocked(res.warning);
      return;
    }
    setBlocked(null);
    setText('');
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
  };

  const guidedUpload = () => {
    const purpose = party === 'customer' ? 'issue_photo' : 'site_before';
    requestCapture(purpose, (uri) => {
      const m = logCapture(purpose, uri, job.id);
      const r = addIssuePhoto(job.id, m);
      if (!r.ok) showMessage('Upload not allowed', r.error);
    }, job.id);
  };
  const canGuidedUpload = !closed && (party === 'customer' ? ['requested', 'price_agreed', 'funded'].includes(job.status) : ['funded', 'in_progress'].includes(job.status));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'left', 'right', 'bottom']}>
      {/* Header */}
      <Row style={{ padding: space.md, borderBottomWidth: 1, borderBottomColor: c.border }} gap={space.sm}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Back">
          <Icon name="chevron-back" size={24} />
        </Pressable>
        <Pressable style={{ flex: 1 }} onPress={() => router.push({ pathname: '/job/[id]', params: { id: job.id } })}>
          <Txt v="h3" numberOfLines={1}>
            {other}
          </Txt>
          <Txt v="small" muted numberOfLines={1}>
            {job.title} · {category(job.categoryId).name}
          </Txt>
        </Pressable>
        {job.status === 'funded' && job.escrow.state === 'held' ? (
          <Pressable onPress={() => router.push({ pathname: '/track/[id]', params: { id: job.id } })} accessibilityRole="button" accessibilityLabel="Live map" hitSlop={8} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: 6 }}>
            <Icon name="map" size={18} color={c.primary} />
          </Pressable>
        ) : null}
        {['funded', 'in_progress', 'proof_submitted', 'disputed'].includes(job.status) && disclosed ? <SafetyButton job={job} compact /> : <JobStatusPill status={job.status} />}
      </Row>
      <NetworkBanner />

      {/* Job strip */}
      <Row style={{ paddingHorizontal: space.md, paddingVertical: space.sm, backgroundColor: c.surface }} gap={space.md}>
        <Row gap={4} style={{ flex: 1 }}>
          <Icon name="time-outline" size={14} color={c.textMuted} />
          <Txt v="small" muted numberOfLines={1}>
            {windowLabel(job.window)}
          </Txt>
        </Row>
        <Row gap={4}>
          <Icon name={disclosed ? 'location' : 'lock-closed'} size={14} color={disclosed ? c.success : c.textMuted} />
          <Txt v="small" muted numberOfLines={1}>
            {disclosed || party === 'customer' ? job.address.area : `${job.address.area} (exact address after Sleek Protect Pay)`}
          </Txt>
        </Row>
      </Row>
      <Row style={{ paddingHorizontal: space.md, paddingTop: space.sm, justifyContent: 'space-between' }}>
        <EscrowBadge job={job} compact />
        <AutoReleaseCountdown job={job} compact />
      </Row>

      <RequestGate job={job} party={party} other={other} />
      {chatOpen(job) ? <FeesBar job={job} party={party} /> : null}
      {chatOpen(job) ? <PricePoolPanel job={job} party={party} /> : null}
      <PriceCheckPopup job={job} party={party} other={other} />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={8}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: space.md, gap: space.sm }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => <Bubble m={item} mine={item.from === party} party={party} job={job} queuedLabel={(item as { queued?: boolean }).queued ? t('chat.queued') : undefined} />}
          initialNumToRender={20}
          windowSize={7}
        />

        {blocked ? (
          <View style={{ paddingHorizontal: space.md, paddingBottom: space.sm }}>
            <Banner tone="danger" icon="ban-outline" title={t('chat.blocked')} body={blocked} />
            <View style={{ marginTop: 6 }}>
              <WhyRule id="contacts" label="Why are phone numbers blocked?" />
            </View>
          </View>
        ) : live && !live.allowed ? (
          <View style={{ paddingHorizontal: space.md, paddingBottom: space.sm }}>
            <Banner tone="warning" icon="warning-outline" body={t('chat.looksLikeContact')} />
          </View>
        ) : null}

        {closed ? (
          <View style={{ padding: space.md, borderTopWidth: 1, borderTopColor: c.border }}>
            <Txt v="small" muted center>
              This job is closed. The chat is kept as a permanent record.
            </Txt>
          </View>
        ) : (
          <>
          {tools && party === 'artisan' && chatOpen(job) ? <ArtisanTools job={job} onDone={() => setTools(false)} /> : null}
          <Row style={{ padding: space.sm, borderTopWidth: 1, borderTopColor: c.border, alignItems: 'flex-end' }} gap={space.sm}>
            {party === 'artisan' && chatOpen(job) ? (
              <Pressable onPress={() => setTools(!tools)} accessibilityRole="button" accessibilityLabel="Fees and materials" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: tools ? c.primary : c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={tools ? 'close' : 'add'} color={tools ? c.primaryText : c.primary} />
              </Pressable>
            ) : null}
            {canGuidedUpload && chatOpen(job) ? (
              <Pressable
                onPress={guidedUpload}
                accessibilityRole="button"
                accessibilityLabel={party === 'customer' ? 'Upload photo of the issue' : 'Photo before starting'}
                style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name="camera-outline" color={c.primary} />
              </Pressable>
            ) : null}
            <TextInput
              value={text}
              onChangeText={(t) => {
                setText(t);
                if (blocked) setBlocked(null);
              }}
              placeholder={chatOpen(job) ? t('chat.placeholder') : 'Chat opens after the request is accepted'}
              editable={chatOpen(job)}
              placeholderTextColor={c.textMuted}
              multiline
              maxLength={1000}
              style={{ flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, paddingHorizontal: space.md, paddingTop: 12, paddingBottom: 10, backgroundColor: c.surface, color: c.text, fontSize: 16 }}
            />
            <Pressable
              onPress={send}
              disabled={!text.trim() || sendBlocked}
              accessibilityRole="button"
              accessibilityLabel="Send"
              accessibilityState={{ disabled: !text.trim() || sendBlocked }}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: text.trim() && !sendBlocked ? c.primary : c.border, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name="send" color={text.trim() && !sendBlocked ? c.primaryText : c.textMuted} size={18} />
            </Pressable>
          </Row>
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Bubble({ m, mine, party, job, queuedLabel }: { m: ChatMessage; mine: boolean; party: 'customer' | 'artisan'; job: Job; queuedLabel?: string }) {
  const { c } = useTheme();
  if (m.kind === 'price_check' && m.priceCheck) return <PriceCheckCard m={m} party={party} />;
  if (m.kind === 'system') {
    return (
      <View style={{ alignSelf: 'center', maxWidth: '92%', backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: space.sm, flexDirection: 'row', gap: 6 }}>
        <Icon name="shield-checkmark-outline" size={14} color={c.primary} style={{ marginTop: 2 }} />
        <Txt v="small" style={{ flexShrink: 1 }}>
          {m.text}
        </Txt>
      </View>
    );
  }
  if (m.kind === 'voice' && m.voice) {
    return (
      <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', width: 240, backgroundColor: c.surface, borderRadius: 18, padding: 10 }}>
        <VoiceChip clip={m.voice} light />
        <Txt v="tiny" muted style={{ marginTop: 4 }}>
          Voice note · {time(m.at)}
        </Txt>
      </View>
    );
  }
  if (m.kind === 'fee' && m.feeId) return <FeeOfferBubble m={m} mine={mine} job={job} />;
  if (m.kind === 'materials' && m.materials) return <MaterialsBubble m={m} mine={mine} job={job} />;
  if (m.kind === 'price') {
    const offer = job.pricePool.offers.find((o) => o.id === m.offerId);
    const tone = offer?.status === 'accepted' ? 'success' : offer?.status === 'pending' ? 'warning' : 'neutral';
    const t = toneColors(c, tone);
    return (
      <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', borderWidth: 1, borderColor: t.fg, backgroundColor: t.bg, borderRadius: radius.md, padding: space.md, minWidth: 180 }}>
        <Row gap={6}>
          <Icon name="pricetag-outline" size={16} color={t.fg} />
          <Txt v="tiny" color={t.fg}>
            {m.text.startsWith('Counter') ? 'COUNTER-OFFER' : 'PRICE OFFER'} · {(offer?.status ?? '').toUpperCase()}
          </Txt>
        </Row>
        <Txt v="h2" style={{ marginTop: 4 }}>
          {offer ? naira(offer.amount) : m.text}
        </Txt>
        {offer?.note ? (
          <Txt v="small" muted>
            {offer.note}
          </Txt>
        ) : null}
        <Txt v="tiny" muted style={{ marginTop: 4 }}>
          {mine ? 'You' : m.from === 'customer' ? 'Customer' : 'Artisan'} · {time(m.at)}
        </Txt>
      </View>
    );
  }
  return (
    <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '80%' }}>
      <View style={{ backgroundColor: mine ? c.primary : c.surface, borderRadius: 18, borderBottomRightRadius: mine ? 4 : 18, borderBottomLeftRadius: mine ? 18 : 4, padding: m.media ? 4 : 12 }}>
        {m.media ? (
          <View>
            <Image source={{ uri: m.media.uri }} style={{ width: 200, height: 200, borderRadius: 14 }} />
            <Row gap={4} style={{ padding: 6 }}>
              <Icon name="camera-outline" size={12} color={mine ? c.primaryText : c.textMuted} />
              <Txt v="tiny" color={mine ? c.primaryText : c.textMuted}>
                {m.text.toUpperCase()} · LOGGED
              </Txt>
            </Row>
          </View>
        ) : (
          <Txt color={mine ? c.primaryText : c.text}>{m.text}</Txt>
        )}
      </View>
      <Txt v="tiny" muted style={{ alignSelf: mine ? 'flex-end' : 'flex-start', marginTop: 2 }}>
        {queuedLabel ? `⏳ ${queuedLabel}` : time(m.at)}
      </Txt>
    </View>
  );
}

/** The in-chat Price Pool / Price Agreement component. */
function PricePoolPanel({ job, party }: { job: Job; party: 'customer' | 'artisan' }) {
  const { c } = useTheme();
  const proposePrice = useStore((s) => s.proposePrice);
  const acceptPrice = useStore((s) => s.acceptPrice);
  const withdrawOffer = useStore((s) => s.withdrawOffer);
  const [open, setOpen] = useState(job.status === 'requested');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const pending = latestPending(job.pricePool);
  const locked = job.pricePool.locked;
  const where = useStore((s) => s.customers.find((x) => x.id === job.customerId));

  const submit = () => {
    const n = Number(amount.replace(/[^\d]/g, ''));
    const err = validateAmount(n);
    if (err) return setError(err);
    const r = proposePrice(job.id, n);
    if (!r.ok) return setError(r.error);
    setError(null);
    setAmount('');
  };
  const over = useStore((s) => (party === 'customer' && pending ? s.messages.find((m) => m.jobId === job.id && m.kind === 'price_check' && m.priceCheck && pending.amount >= m.priceCheck.amount * 0.9 && pending.amount > m.priceCheck.high * 1.1)?.priceCheck : undefined));
  const accept = () =>
    confirmAction(over ? 'Above the usual price' : 'Lock this price?', `${over ? `Most people pay ${naira(over.low)} – ${naira(over.high)} for this. ` : ''}${naira(pending!.amount)} will be permanently locked for this job. ${party === 'customer' ? 'You’ll then pay it into Sleek Protect Pay.' : 'The customer will then pay it into Sleek Protect Pay.'}`, 'Accept & lock', () => {
      const r = acceptPrice(job.id);
      if (!r.ok) showMessage('Could not accept', r.error);
    });

  if (locked) {
    return (
      <View style={{ margin: space.md, marginBottom: 0, padding: space.md, borderRadius: radius.md, backgroundColor: c.successSoft }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={6}>
            <Icon name="lock-closed" size={16} color={c.success} />
            <Txt v="bodyStrong" color={c.success}>
              Price locked · {naira(locked.amount)}
            </Txt>
          </Row>
          {job.status === 'price_agreed' && party === 'customer' ? (
            <Button small full={false} title="Pay into Sleek Protect Pay" icon="shield-checkmark-outline" onPress={() => router.push({ pathname: '/escrow/[id]', params: { id: job.id } })} />
          ) : job.status === 'price_agreed' ? (
            <Txt v="small" muted>
              Waiting for payment
            </Txt>
          ) : (
            <Txt v="small" color={c.success}>
              {job.escrow.state === 'held' || job.escrow.state === 'frozen' ? 'Protected in Sleek Protect Pay' : job.escrow.state.replace('_', ' ')}
            </Txt>
          )}
        </Row>
      </View>
    );
  }
  if (job.status !== 'requested') return null;

  return (
    <View style={{ margin: space.md, marginBottom: 0, borderRadius: radius.md, borderWidth: 1, borderColor: c.primary, backgroundColor: c.primarySoft }}>
      <Pressable onPress={() => setOpen(!open)} style={{ padding: space.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={6}>
            <Icon name="pricetag-outline" size={16} color={c.primary} />
            <Txt v="bodyStrong">Price Pool</Txt>
            {pending ? (
              <Txt v="small" muted>
                · {pending.by === party ? 'your offer' : 'their offer'} {naira(pending.amount)}
              </Txt>
            ) : (
              <Txt v="small" muted>
                · no offer yet
              </Txt>
            )}
          </Row>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color={c.textMuted} />
        </Row>
      </Pressable>
      {open ? (
        <View style={{ paddingHorizontal: space.md, paddingBottom: space.md, gap: space.sm }}>
          {pending && canAccept(job.pricePool, party) ? (
            <Button title={`Accept ${naira(pending.amount)}`} icon="checkmark-circle" onPress={accept} />
          ) : pending ? (
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="small" muted>
                Waiting for {party === 'customer' ? 'the artisan' : 'the customer'} to accept or counter.
              </Txt>
              <Pressable onPress={() => withdrawOffer(job.id)}>
                <Txt v="small" color={c.danger}>
                  Withdraw
                </Txt>
              </Pressable>
            </Row>
          ) : null}
          <Row gap={space.sm}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, paddingHorizontal: space.sm }}>
              <Txt muted>₦</Txt>
              <TextInput
                value={amount}
                onChangeText={(t) => setAmount(t.replace(/[^\d]/g, ''))}
                keyboardType="number-pad"
                placeholder={pending ? 'Counter amount' : 'Propose amount'}
                placeholderTextColor={c.textMuted}
                style={{ flex: 1, minHeight: 40, color: c.text, fontSize: 16, paddingHorizontal: 4 }}
              />
            </View>
            <Button small full={false} title={pending ? 'Counter' : 'Propose'} onPress={submit} />
          </Row>
          {error ? (
            <Txt v="small" color={c.danger}>
              {error}
            </Txt>
          ) : (
            <Row gap={8} style={{ justifyContent: 'space-between' }}>
              <Txt v="tiny" muted style={{ flex: 1 }}>
                Either side can propose or counter. Once both agree, the price is locked permanently.
              </Txt>
              <WhyRule id="pricePool" />
            </Row>
          )}
          {where ? <PriceGuide categoryId={job.categoryId} city={where.city} area={where.area} offer={Number(amount) || pending?.amount} /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** Before the chat opens: the artisan accepts (or declines); then any fee before work is paid. */
function RequestGate({ job, party, other }: { job: Job; party: 'customer' | 'artisan'; other: string }) {
  const { c } = useTheme();
  const accept = useStore((s) => s.acceptRequest);
  const decline = useStore((s) => s.declineJob);
  if (job.status !== 'requested' || chatOpen(job)) return null;
  const b = bookingFeeOf(job);
  const bl = b ? FEE_LABEL[b.type].toLowerCase() : '';
  const box = { margin: space.md, marginBottom: 0, padding: space.md, borderRadius: radius.lg, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, gap: space.sm } as const;
  if (!job.acceptedAt) {
    if (party === 'customer') {
      return (
        <View style={box}>
          <Row gap={8}>
            <Icon name="hourglass-outline" color={c.primary} />
            <Txt v="bodyStrong" style={{ flex: 1 }}>
              Waiting for {other} to accept
            </Txt>
          </Row>
          <Txt v="small" muted>
            {b ? `Once they accept, you pay their ${naira(b.amount)} ${bl} and the chat opens.` : 'Once they accept, the chat opens. Nothing to pay first.'} Requests not accepted within {ACCEPT_HOURS} hours close automatically.
          </Txt>
        </View>
      );
    }
    return (
      <View style={box}>
        <Txt v="bodyStrong">New request</Txt>
        <Txt>{job.description}</Txt>
        {job.voiceNote ? <VoiceChip clip={job.voiceNote} /> : null}
        <Txt v="small" muted>
          {job.requestKind ? `${kindLabel(job.requestKind)} · ` : ''}
          {windowLabel(job.window)}
          {job.days && job.days > 1 ? ` · ${job.days} days` : ''} · {job.address.area}
          {b ? ` · ${bl} ${naira(b.amount)}` : ''}
        </Txt>
        {job.feeSuggestion && job.feeSuggestion.type !== 'none' ? (
          <Row gap={6} style={{ alignItems: 'flex-start' }}>
            <Icon name="sparkles" size={14} color={c.primary} style={{ marginTop: 2 }} />
            <Txt v="small" style={{ flex: 1 }}>
              Sleek AI: {job.feeSuggestion.reason} You can ask for {job.feeSuggestion.type === 'inspection' ? 'an inspection' : 'a consultancy'} fee once the chat opens.
            </Txt>
          </Row>
        ) : null}
        <Row gap={space.sm}>
          <Button small full={false} variant="ghost" title="Decline" style={{ flex: 1 }} onPress={() => { const r = decline(job.id, 'Not available'); if (!r.ok) showMessage('Not possible', r.error); }} />
          <Button small full={false} title="Accept" icon="checkmark" style={{ flex: 1 }} onPress={() => { const r = accept(job.id); if (!r.ok) showMessage('Not possible', r.error); }} />
        </Row>
      </View>
    );
  }
  return (
    <View style={box}>
      <Row gap={8}>
        <Icon name="checkmark-circle" color={c.success} />
        <Txt v="bodyStrong" style={{ flex: 1 }}>
          {party === 'customer' ? `${other} accepted` : 'You accepted'}
        </Txt>
      </Row>
      <Txt v="small" muted>
        {party === 'customer' ? `Pay the ${naira(b!.amount)} ${bl} to open the chat. ${FEE_HELP[b!.type]}${b!.credit ? ' It comes off the job price if you go ahead.' : ''}` : `The chat opens when the customer pays your ${naira(b!.amount)} ${bl}.`}
      </Txt>
      {party === 'customer' ? <Button small title={`Pay ${naira(b!.amount)}`} icon="shield-checkmark" onPress={() => router.push({ pathname: '/fee/[id]', params: { id: job.id, feeId: b!.id } })} /> : null}
    </View>
  );
}

const FEE_STATUS: Record<JobFee['status'], string> = { negotiating: 'agreeing', unpaid: 'agreed · not paid', held: 'paid · protected', released: 'paid to artisan', refunded: 'refunded' };

/** Fees on this job, plus Sleek AI's suggestion while no inspection/consultancy fee exists. */
function FeesBar({ job, party }: { job: Job; party: 'customer' | 'artisan' }) {
  const { c } = useTheme();
  const markDone = useStore((s) => s.markFeeDone);
  const requestFee = useStore((s) => s.requestFee);
  const artisan = useStore((s) => s.artisans.find((a) => a.id === job.artisanId));
  const fees = job.fees ?? [];
  const sug = job.feeSuggestion;
  const hasExtra = fees.some((f) => f.type !== 'booking');
  // An upfront inspection / consultation already covers Sleek AI's suggestion.
  const showSuggestion = sug && sug.type !== 'none' && !hasExtra && job.status === 'requested';
  if (!fees.length && !showSuggestion) return null;
  const prefill = sug && sug.type !== 'none' && artisan ? tradeFees(artisan, job.categoryId)[sug.type] ?? 5000 : 5000;
  return (
    <View style={{ marginHorizontal: space.md, marginTop: space.sm, gap: 6 }}>
      {fees.map((f) => (
        <Row key={f.id} gap={8} style={{ alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: space.sm, paddingVertical: 6 }}>
          <Icon name={f.status === 'held' || f.status === 'released' ? 'shield-checkmark' : 'cash-outline'} size={16} color={f.status === 'held' || f.status === 'released' ? c.success : c.warning} />
          <Txt v="small" style={{ flex: 1 }}>
            {FEE_LABEL[f.type]} {naira(f.status === 'negotiating' ? latestFeeOffer(f.pool)?.amount ?? f.amount : f.amount)} · {FEE_STATUS[f.status]}
          </Txt>
          {party === 'customer' && f.status === 'unpaid' ? <Button small full={false} title="Pay" onPress={() => router.push({ pathname: '/fee/[id]', params: { id: job.id, feeId: f.id } })} /> : null}
          {party === 'artisan' && f.status === 'held' && f.type !== 'booking' ? <Button small full={false} variant="secondary" title={f.type === 'inspection' ? 'Inspection done' : 'Consultation done'} onPress={() => { const r = markDone(job.id, f.id); if (!r.ok) showMessage('Not possible', r.error); }} /> : null}
        </Row>
      ))}
      {showSuggestion ? (
        <Row gap={8} style={{ alignItems: 'center', backgroundColor: c.primarySoft, borderRadius: radius.md, padding: space.sm }}>
          <Icon name="sparkles" size={16} color={c.primary} />
          <Txt v="small" style={{ flex: 1 }}>
            {party === 'artisan' ? `Sleek AI: this probably needs ${sug!.type === 'inspection' ? 'an inspection' : 'a consultation'} before you price it.` : `Sleek AI: the artisan may need ${sug!.type === 'inspection' ? 'to inspect first' : 'a consultation first'}.`}
          </Txt>
          {party === 'artisan' ? <Button small full={false} title={`Ask ${naira(prefill)}`} onPress={() => { const r = requestFee(job.id, sug!.type as 'inspection' | 'consultancy', prefill); if (!r.ok) showMessage('Not possible', r.error); }} /> : null}
        </Row>
      ) : null}
    </View>
  );
}

/** Artisan tools: ask for an inspection or consultancy fee, or send a materials list. */
function ArtisanTools({ job, onDone }: { job: Job; onDone: () => void }) {
  const { c } = useTheme();
  const requestFee = useStore((s) => s.requestFee);
  const sendMaterials = useStore((s) => s.sendMaterials);
  const artisan = useStore((s) => s.artisans.find((a) => a.id === job.artisanId));
  const [mode, setMode] = useState<'menu' | 'inspection' | 'consultancy' | 'materials'>('menu');
  const [amount, setAmount] = useState('');
  const [list, setList] = useState('');
  const [error, setError] = useState<string | null>(null);
  const fees = artisan ? tradeFees(artisan, job.categoryId) : { booking: 0 };
  const box = { marginHorizontal: space.md, marginBottom: space.sm, padding: space.md, borderRadius: radius.lg, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, gap: space.sm } as const;
  if (mode === 'menu') {
    return (
      <View style={box}>
        <Button small variant="secondary" icon="search-outline" title="Ask for an inspection fee" onPress={() => { setAmount(String(fees.inspection ?? 5000)); setMode('inspection'); }} />
        <Button small variant="secondary" icon="bulb-outline" title="Ask for a consultation fee" onPress={() => { setAmount(String(fees.consultancy ?? 10000)); setMode('consultancy'); }} />
        <Button small variant="secondary" icon="list-outline" title="Send a materials list" onPress={() => setMode('materials')} />
      </View>
    );
  }
  if (mode === 'materials') {
    const lines = list.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const m = l.match(/^(\d+)\s*[x×]?\s+(.*)$/i); return m ? { qty: Number(m[1]), name: m[2] } : { qty: 1, name: l }; });
    return (
      <View style={box}>
        <Txt v="bodyStrong">Materials the customer should buy</Txt>
        <Field multiline placeholder={'One item per line, e.g.\n2 brake pads (Corolla 2012)\n1 brake fluid'} value={list} onChangeText={setList} error={error} />
        <Row gap={space.sm}>
          <Button small full={false} variant="ghost" title="Back" style={{ flex: 1 }} onPress={() => setMode('menu')} />
          <Button small full={false} title={`Send ${lines.length || ''} item${lines.length === 1 ? '' : 's'}`} style={{ flex: 1 }} onPress={() => { const r = sendMaterials(job.id, lines); if (!r.ok) return setError(r.error); onDone(); }} />
        </Row>
      </View>
    );
  }
  return (
    <View style={box}>
      <Txt v="bodyStrong">{FEE_LABEL[mode]}</Txt>
      <Txt v="small" muted>
        {FEE_HELP[mode]} The customer can accept or counter. It’s paid into Sleek Protect Pay and released when you mark it done.
      </Txt>
      <Field placeholder="Amount in ₦" value={amount} onChangeText={(t) => setAmount(t.replace(/\D/g, ''))} keyboardType="number-pad" error={error} />
      <Row gap={space.sm}>
        <Button small full={false} variant="ghost" title="Back" style={{ flex: 1 }} onPress={() => setMode('menu')} />
        <Button small full={false} title="Send" style={{ flex: 1 }} onPress={() => { const r = requestFee(job.id, mode, Number(amount)); if (!r.ok) return setError(r.error); onDone(); }} />
      </Row>
    </View>
  );
}

/** A fee offer in the chat: accept or counter, like the job price. */
function FeeOfferBubble({ m, mine, job }: { m: ChatMessage; mine: boolean; job: Job }) {
  const { c } = useTheme();
  const acceptFee = useStore((s) => s.acceptFee);
  const counterFee = useStore((s) => s.counterFee);
  const session = useStore((s) => s.session);
  const [counter, setCounter] = useState('');
  const f = job.fees?.find((x) => x.id === m.feeId);
  if (!f) return null;
  const offer = f.pool.offers.find((o) => o.id === m.offerId);
  const party = session.userId === job.customerId ? 'customer' : 'artisan';
  const pending = offer?.status === 'pending';
  const canAct = pending && f.status === 'negotiating' && canAcceptFee(f.pool, party);
  const tone = toneColors(c, offer?.status === 'accepted' ? 'success' : pending ? 'warning' : 'neutral');
  return (
    <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', borderWidth: 1, borderColor: tone.fg, backgroundColor: tone.bg, borderRadius: radius.md, padding: space.md, width: 260, gap: 4 }}>
      <Txt v="tiny" color={tone.fg}>
        {FEE_LABEL[f.type].toUpperCase()} · {(offer?.status ?? '').toUpperCase()}
      </Txt>
      <Txt v="h2">{offer ? naira(offer.amount) : m.text}</Txt>
      <Txt v="small" muted>
        {FEE_HELP[f.type]}
      </Txt>
      {canAct ? (
        <View style={{ gap: 6, marginTop: 4 }}>
          <Button small title={`Accept ${naira(offer!.amount)}`} onPress={() => { const r = acceptFee(job.id, f.id); if (!r.ok) showMessage('Not possible', r.error); }} />
          <Row gap={6}>
            <View style={{ flex: 1 }}>
              <Field placeholder="Counter ₦" value={counter} onChangeText={(t) => setCounter(t.replace(/\D/g, ''))} keyboardType="number-pad" />
            </View>
            <Button small full={false} variant="secondary" title="Counter" onPress={() => { const r = counterFee(job.id, f.id, Number(counter)); if (!r.ok) showMessage('Not possible', r.error); else setCounter(''); }} />
          </Row>
        </View>
      ) : null}
      <Txt v="tiny" muted>
        {mine ? 'You' : m.from === 'customer' ? 'Customer' : 'Artisan'} · {time(m.at)}
      </Txt>
    </View>
  );
}

/**
 * The artisan's materials list. For the customer, Sleek AI matches every line to
 * the cheapest listing on Sleek Services and offers to book it all in one tap.
 * Everything stays inside Sleek: payment is protected and a Sleek rider delivers.
 */
function MaterialsBubble({ m, mine, job }: { m: ChatMessage; mine: boolean; job: Job }) {
  const { c } = useTheme();
  const session = useStore((s) => s.session);
  const products = useStore((s) => s.products);
  const placeOrder = useStore((s) => s.placeOrder);
  const customer = useStore((s) => s.customers.find((x) => x.id === job.customerId));
  const isCustomer = session.userId === job.customerId;
  const matches = useMemo(() => matchMaterials(m.materials ?? [], products), [m.materials, products]);
  const found = matches.filter((x) => x.item);
  const total = matchedTotal(found);
  const [state, setState] = useState<'ask' | 'busy' | 'done' | 'dismissed'>('ask');
  const [orderId, setOrderId] = useState<string | null>(null);
  const toArtisan = isLocationDisclosed(job);
  const [confirming, setConfirming] = useState(false);

  const book = async () => {
    setConfirming(false);
    if (!found.length) return;
    setState('busy');
    // Order exactly these items, without touching anything already in the cart.
    const saved = useStore.getState().cart;
    useStore.setState({ cart: found.map((x) => ({ itemId: x.item!.id, qty: x.qty })) });
    const address = toArtisan ? `${job.address.line1}, ${job.address.area}` : `${customer?.addresses[0]?.line1 ?? ''}, ${customer?.addresses[0]?.area ?? customer?.area ?? ''}`;
    const r = await placeOrder({ deliverTo: toArtisan ? 'artisan' : 'customer', jobId: toArtisan ? job.id : undefined, address, method: 'card' });
    useStore.setState({ cart: saved });
    if (!r.ok) {
      setState('ask');
      return showMessage('Couldn’t book', r.error);
    }
    setOrderId(r.value);
    setState('done');
  };

  return (
    <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', width: 290, gap: space.sm }}>
      <View style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, padding: space.md, gap: 6 }}>
        <Row gap={6}>
          <Icon name="list" size={16} color={c.primary} />
          <Txt v="bodyStrong">Materials needed</Txt>
        </Row>
        {m.materials!.map((l, i) => (
          <Txt key={i} v="small">
            {l.qty} × {l.name}
          </Txt>
        ))}
        {!isCustomer ? (
          <Txt v="tiny" muted>
            Sleek AI offers the customer the cheapest prices on Sleek Services, delivered to you.
          </Txt>
        ) : null}
        <Txt v="tiny" muted>
          {time(m.at)}
        </Txt>
      </View>

      {isCustomer && state !== 'dismissed' && found.length ? (
        <View style={{ borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: c.tints.violet.bg, backgroundColor: c.card }}>
          <View style={{ backgroundColor: c.tints.violet.bg, paddingHorizontal: space.md, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="sparkles" size={14} color={c.tints.violet.fg} />
            <Txt v="tiny" color={c.tints.violet.fg} style={{ letterSpacing: 0.6 }}>
              SLEEK AI
            </Txt>
          </View>
          <View style={{ padding: space.md, gap: 6 }}>
            {state === 'done' ? (
              <>
                <Row gap={6}>
                  <Icon name="checkmark-circle" size={18} color={c.success} />
                  <Txt v="bodyStrong">Booked · {naira(total)}</Txt>
                </Row>
                <Txt v="small" muted>
                  A Sleek rider is bringing it to {toArtisan ? 'your artisan' : 'you'}.
                </Txt>
                <Button small variant="secondary" title="Track order" icon="navigate-outline" onPress={() => orderId && router.push({ pathname: '/orders/[id]', params: { id: orderId } })} />
              </>
            ) : (
              <>
                <Txt v="bodyStrong">Can I book these for you?</Txt>
                {found.map((x, i) => (
                  <Row key={i} style={{ justifyContent: 'space-between' }} gap={6}>
                    <Txt v="small" numberOfLines={1} style={{ flex: 1 }}>
                      {x.qty} × {x.item!.name}
                    </Txt>
                    <Txt v="small" style={{ fontWeight: '600' }}>
                      {naira(x.item!.price * x.qty)}
                    </Txt>
                  </Row>
                ))}
                {found.length < matches.length ? (
                  <Txt v="tiny" muted>
                    {matches.length - found.length} item{matches.length - found.length === 1 ? '' : 's'} not on Sleek Services yet
                  </Txt>
                ) : null}
                <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
                  <Txt v="small" muted>
                    Cheapest on Sleek · delivered
                  </Txt>
                  <Txt v="bodyStrong">{naira(total)}</Txt>
                </Row>
                <Row gap={space.sm} style={{ marginTop: 4 }}>
                  <Button small variant="ghost" title="Not now" full={false} style={{ flex: 1 }} onPress={() => setState('dismissed')} />
                  <Button small title="Yes, book" icon="flash" full={false} style={{ flex: 1.4 }} loading={state === 'busy'} onPress={() => setConfirming(true)} />
                  <AddressConfirm
                    visible={confirming}
                    title="Deliver to this address?"
                    address={
                      toArtisan
                        ? { who: 'Your artisan, at the job', label: job.title, lines: [job.address.line1, `${job.address.area}, ${job.address.city}`] }
                        : { who: 'You', label: customer?.addresses[0]?.label, lines: [customer?.addresses[0]?.line1 ?? '', `${customer?.addresses[0]?.area ?? customer?.area ?? ''}${customer?.addresses[0]?.city ? `, ${customer.addresses[0].city}` : ''}`] }
                    }
                    note={`${toArtisan ? 'The rider brings it to the job, for your artisan.' : 'The rider brings it to you, not to your artisan.'} You pay ${naira(total)} by card.`}
                    confirmLabel={`Yes, deliver here · Pay ${naira(total)}`}
                    onConfirm={book}
                    onChange={() => {
                      // Change it at checkout: the items go into the cart, with nothing else lost.
                      setConfirming(false);
                      const cart = useStore.getState().cart;
                      useStore.setState({ cart: [...cart.filter((l) => !found.some((x) => x.item!.id === l.itemId)), ...found.map((x) => ({ itemId: x.item!.id, qty: x.qty }))] });
                      router.push({ pathname: '/cart', params: toArtisan ? { jobId: job.id } : {} });
                    }}
                    onClose={() => setConfirming(false)}
                  />
                </Row>
              </>
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}
