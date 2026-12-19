import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Gradient, PressScale } from '../components/kit';
import { Icon, Row, Txt } from '../components/ui';
import { category, categoryName } from '../data/categories';
import { readyForWork } from '../domain/activation';
import { moderateMessage } from '../domain/moderation';
import { detectNeed, isNightHour, urgencyDays, urgencyLabel } from '../domain/voiceIntent';
import { type Listening, startListening, voiceMode } from '../services/voice';
import { useStore } from '../store';
import { radius, space } from '../theme';

type Phase = 'idle' | 'listening' | 'heard';

const EXAMPLES = [
  { text: 'My AC is not cooling at all', cat: 'ac_tech' },
  { text: 'Burst pipe in the kitchen, come now', cat: 'plumber' },
  { text: 'My car won’t start this morning', cat: 'mechanic' },
];

/** Small green "available now" dot. */
function Pulse() {
  const v = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 900, useNativeDriver: true }), Animated.timing(v, { toValue: 0.4, duration: 900, useNativeDriver: true })]));
    l.start();
    return () => l.stop();
  }, [v]);
  return <Animated.View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#4ADE80', opacity: v }} />;
}

/** Expanding rings behind the mic while listening. */
function Rings({ on }: { on: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) return;
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    v.setValue(0);
    loop.start();
    return () => loop.stop();
  }, [on, v]);
  if (!on) return null;
  return (
    <>
      {[0, 0.5].map((off) => {
        const p = Animated.modulo(Animated.add(v, off), 1);
        return (
          <Animated.View
            key={off}
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: 132,
              height: 132,
              borderRadius: 66,
              borderWidth: 2,
              borderColor: 'rgba(125,211,252,0.7)',
              opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
              transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [1, 2.1] }) }],
            }}
          />
        );
      })}
    </>
  );
}

/** Little live waveform. */
function Wave({ on }: { on: boolean }) {
  const bars = useRef([0, 1, 2, 3, 4, 5, 6].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    if (!on) return;
    const loops = bars.map((b, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(b, { toValue: 1, duration: 260 + i * 40, useNativeDriver: true }),
          Animated.timing(b, { toValue: 0.25, duration: 260 + i * 40, useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [on, bars]);
  return (
    <Row gap={5} style={{ height: 28, alignItems: 'center', opacity: on ? 1 : 0 }}>
      {bars.map((b, i) => (
        <Animated.View key={i} style={{ width: 4, height: 26, borderRadius: 2, backgroundColor: '#7DD3FC', transform: [{ scaleY: b }] }} />
      ))}
    </Row>
  );
}

/**
 * Go live: say what you need, Sleek works out the trade and how soon, then the
 * matcher offers the job to the best available verified pros. Nothing to fill in.
 */
export default function GoLive() {

  const artisans = useStore((s) => s.artisans);
  const [phase, setPhase] = useState<Phase>('idle');
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const listening = useRef<Listening | null>(null);
  const mode = voiceMode();

  const need = useMemo(() => detectNeed(text), [text]);
  const catId = pick ?? need.categoryId;
  const night = isNightHour(new Date());
  const available = useMemo(
    () => (catId ? artisans.filter((a) => !a.suspended && readyForWork(a) && [...a.skills, ...a.workers.flatMap((w) => w.skills)].some((k) => k.categoryId === catId && k.status === 'approved')).length : 0),
    [artisans, catId],
  );

  const readyNow = useMemo(() => artisans.filter((a) => !a.suspended && readyForWork(a)).length, [artisans]);

  useEffect(() => () => listening.current?.stop(), []);

  const listen = () => {
    if (phase === 'listening') {
      listening.current?.stop();
      return;
    }
    setError(null);
    setPick(null);
    setText('');
    if (mode === 'keyboard') {
      setTyping(true);
      setError('Tap the mic on your keyboard and speak.');
      return;
    }
    setPhase('listening');
    listening.current = startListening({
      onText: (t) => setText(t),
      onEnd: () => setPhase('heard'),
      onError: (m) => {
        setError(m);
        setPhase('idle');
        setTyping(true);
      },
    });
  };

  const go = () => {
    if (!catId) return;
    const m = moderateMessage(text);
    if (!m.allowed) return setError(m.warning!);
    router.replace({ pathname: '/match', params: { categoryId: catId, desc: text.trim(), when: String(urgencyDays(need.urgency)), auto: '1', via: 'live' } });
  };

  const heard = phase === 'heard' || (typing && text.trim().length > 3);
  const ink = '#070B14';
  const glass = 'rgba(255,255,255,0.06)';
  const hair = 'rgba(255,255,255,0.10)';
  const listeningNow = phase === 'listening';
  const tryIt = (t: string) => {
    listening.current?.stop();
    setPick(null);
    setError(null);
    setText(t);
    setPhase('heard');
  };

  return (
    <View style={{ flex: 1, backgroundColor: ink }}>
      <Gradient colors={['#0E1626', ink, '#05080F']} angle={175} />
      {/* soft light behind the mic */}
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right', 'bottom']}>
        <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.lg, paddingTop: space.sm }}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: glass, borderWidth: 1, borderColor: hair, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="close" size={20} color="#FFFFFF" />
          </Pressable>
          <Row gap={7} style={{ backgroundColor: glass, borderWidth: 1, borderColor: hair, paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#F87171' }} />
            <Txt v="tiny" color="#FFFFFF" style={{ fontWeight: '700', letterSpacing: 1.4 }}>
              LIVE
            </Txt>
          </Row>
          <Pressable onPress={() => setTyping((t) => !t)} accessibilityRole="button" accessibilityLabel={typing ? 'Use voice' : 'Type instead'} hitSlop={8} style={{ height: 40, borderRadius: 20, paddingHorizontal: 14, backgroundColor: glass, borderWidth: 1, borderColor: hair, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name={typing ? 'mic-outline' : 'create-outline'} size={16} color="#E2E8F0" />
            <Txt v="small" color="#E2E8F0" style={{ fontWeight: '600' }}>
              {typing ? 'Voice' : 'Type'}
            </Txt>
          </Pressable>
        </Row>

        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: space.lg, paddingBottom: space.lg, alignItems: 'center' }} keyboardShouldPersistTaps="handled">
          <Txt v="tiny" color="#7DD3FC" style={{ marginTop: space.lg, fontWeight: '700', letterSpacing: 1.6 }}>
            {listeningNow ? 'LISTENING' : heard ? 'GOT IT' : 'SAY IT, WE’LL FIND THEM'}
          </Txt>
          <Txt v="h1" color="#FFFFFF" center style={{ marginTop: 6 }}>
            {listeningNow ? 'Go ahead…' : heard ? 'Is this right?' : 'What do you need?'}
          </Txt>

          <View style={{ height: 236, alignItems: 'center', justifyContent: 'center' }}>
            {[230, 200, 172, 148].map((d) => (
              <View key={d} pointerEvents="none" style={{ position: 'absolute', width: d, height: d, borderRadius: d / 2, backgroundColor: listeningNow ? 'rgba(239,68,68,0.035)' : 'rgba(56,189,248,0.035)' }} />
            ))}
            <View pointerEvents="none" style={{ position: 'absolute', width: 196, height: 196, borderRadius: 98, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' }} />
            <View pointerEvents="none" style={{ position: 'absolute', width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }} />
            <Rings on={listeningNow} />
            <PressScale onPress={listen} label={listeningNow ? 'Stop listening' : 'Start talking'} style={{ width: 120, height: 120, borderRadius: 60, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', shadowColor: listeningNow ? '#EF4444' : '#0EA5E9', shadowOpacity: 0.45, shadowRadius: 26, shadowOffset: { width: 0, height: 10 }, elevation: 12 }}>
              <Gradient colors={listeningNow ? ['#F87171', '#DC2626', '#991B1B'] : ['#38BDF8', '#0EA5E9', '#0369A1']} angle={145} />
              <Icon name={listeningNow ? 'stop' : 'mic'} size={listeningNow ? 36 : 46} color="#FFFFFF" />
            </PressScale>
          </View>
          {listeningNow ? <Wave on /> : (
            <Row gap={7}>
              <Pulse />
              <Txt v="small" color="#94A3B8">
                {readyNow} verified {readyNow === 1 ? 'pro' : 'pros'} available now
              </Txt>
            </Row>
          )}

          {typing ? (
            <TextInput
              value={text}
              onChangeText={(t) => {
                setText(t);
                setPick(null);
              }}
              autoFocus={mode === 'keyboard'}
              multiline
              placeholder="e.g. My kitchen tap is leaking, I need someone now"
              placeholderTextColor="#64748B"
              style={{ alignSelf: 'stretch', marginTop: space.lg, minHeight: 84, color: '#FFFFFF', fontSize: 17, lineHeight: 24, padding: space.md, borderRadius: radius.lg, backgroundColor: glass, borderWidth: 1, borderColor: hair }}
            />
          ) : text ? (
            <Txt color="#FFFFFF" center style={{ fontSize: 20, lineHeight: 28, fontWeight: '600', marginTop: space.lg }}>
              “{text}”
            </Txt>
          ) : null}
          {error ? (
            <Txt v="small" color="#FCA5A5" center style={{ marginTop: space.sm }}>
              {error}
            </Txt>
          ) : null}

          {!heard && !listeningNow && !text ? (
            <View style={{ alignSelf: 'stretch', marginTop: space.xl }}>
              <Txt v="tiny" color="#64748B" style={{ fontWeight: '700', letterSpacing: 1.2, marginBottom: space.sm }}>
                TRY SAYING
              </Txt>
              <View style={{ gap: space.sm }}>
                {EXAMPLES.map((e) => (
                  <PressScale key={e.text} onPress={() => tryIt(e.text)} label={e.text} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: glass, borderWidth: 1, borderColor: hair, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: 12 }}>
                    <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(125,211,252,0.10)', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={category(e.cat).icon} size={17} color="#7DD3FC" />
                    </View>
                    <Txt color="#E2E8F0" style={{ flex: 1 }} numberOfLines={1}>
                      “{e.text}”
                    </Txt>
                    <Icon name="arrow-forward" size={16} color="#64748B" />
                  </PressScale>
                ))}
              </View>
              <Row style={{ marginTop: space.xl, justifyContent: 'space-between' }}>
                {[
                  ['sparkles-outline', 'We find the trade'],
                  ['shield-checkmark-outline', 'Verified pros only'],
                  ['lock-closed-outline', 'Money protected'],
                ].map(([ic, label]) => (
                  <View key={label} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                    <Icon name={ic} size={18} color="#94A3B8" />
                    <Txt v="tiny" color="#94A3B8" center>
                      {label}
                    </Txt>
                  </View>
                ))}
              </Row>
            </View>
          ) : null}

          {heard ? (
            <View style={{ alignSelf: 'stretch', marginTop: space.lg, gap: space.sm }}>
              {catId ? (
                <View style={{ backgroundColor: glass, borderWidth: 1, borderColor: hair, borderRadius: radius.xl, padding: space.md, gap: space.md }}>
                  <Row gap={space.md}>
                    <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(125,211,252,0.12)', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={category(catId).icon} size={22} color="#7DD3FC" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Txt v="bodyStrong" color="#FFFFFF">
                        {categoryName(catId)}
                      </Txt>
                      <Txt v="small" color="#94A3B8">
                        {available} verified {available === 1 ? 'pro' : 'pros'} · {urgencyLabel(need.urgency, need.emergency)}
                        {night && (need.urgency === 'now' || need.urgency === 'today') ? ' · night' : ''}
                      </Txt>
                    </View>
                    {need.emergency ? (
                      <View style={{ backgroundColor: 'rgba(248,113,113,0.16)', borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 4 }}>
                        <Txt v="tiny" color="#FCA5A5" style={{ fontWeight: '700', letterSpacing: 0.6 }}>
                          URGENT
                        </Txt>
                      </View>
                    ) : null}
                  </Row>
                  {need.alternatives.length ? (
                    <Row wrap gap={6}>
                      <Txt v="tiny" color="#94A3B8">
                        Not right?
                      </Txt>
                      {[need.categoryId!, ...need.alternatives]
                        .filter((x) => x !== catId)
                        .slice(0, 3)
                        .map((x) => (
                          <Pressable key={x} onPress={() => setPick(x)} style={{ borderWidth: 1, borderColor: hair, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 }}>
                            <Txt v="tiny" color="#E2E8F0">
                              {categoryName(x)}
                            </Txt>
                          </Pressable>
                        ))}
                    </Row>
                  ) : null}
                </View>
              ) : (
                <Txt color="#FDE68A" center>
                  We couldn’t tell which trade you need. Say it again with a bit more detail, or pick a service.
                </Txt>
              )}
              <Pressable onPress={() => { setText(''); setPhase('idle'); setPick(null); }} style={{ alignSelf: 'center', padding: 6 }}>
                <Txt v="small" color="#94A3B8" style={{ fontWeight: '600' }}>
                  Start again
                </Txt>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>

        {heard ? (
          <View style={{ padding: space.lg, gap: space.sm }}>
            {catId ? (
              <PressScale onPress={go} label="Match me now" style={{ height: 56, borderRadius: radius.lg, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <Icon name="flash" size={18} color={ink} />
                <Txt v="bodyStrong" color={ink}>
                  Match me now
                </Txt>
              </PressScale>
            ) : (
              <PressScale onPress={() => router.replace('/categories')} label="Pick a service" style={{ height: 56, borderRadius: radius.lg, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                <Txt v="bodyStrong" color={ink}>
                  Pick a service
                </Txt>
              </PressScale>
            )}
            <Row gap={6} style={{ justifyContent: 'center' }}>
              <Icon name="shield-checkmark" size={13} color="#86EFAC" />
              <Txt v="tiny" color="#94A3B8">
                Verified pros only · the money is protected
              </Txt>
            </Row>
          </View>
        ) : null}
      </SafeAreaView>
    </View>
  );
}
