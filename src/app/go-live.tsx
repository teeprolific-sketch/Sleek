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
import { radius, space, useTheme } from '../theme';

type Phase = 'idle' | 'listening' | 'heard';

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
  const { c } = useTheme();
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
  const deep = '#071F4D';

  return (
    <View style={{ flex: 1, backgroundColor: deep }}>
      <Gradient colors={['#0B3D91', deep, '#04122E']} angle={170} />
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right', 'bottom']}>
        <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.lg, paddingTop: space.sm }}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12}>
            <Icon name="close" size={26} color="#FFFFFF" />
          </Pressable>
          <Row gap={6} style={{ backgroundColor: 'rgba(239,68,68,0.18)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#F87171' }} />
            <Txt v="tiny" color="#FECACA" style={{ fontWeight: '700', letterSpacing: 0.6 }}>
              LIVE
            </Txt>
          </Row>
          <Pressable onPress={() => setTyping((t) => !t)} accessibilityRole="button" hitSlop={12}>
            <Txt v="small" color="#BAE6FD" style={{ fontWeight: '600' }}>
              {typing ? 'Use voice' : 'Type'}
            </Txt>
          </Pressable>
        </Row>

        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: space.lg, alignItems: 'center' }} keyboardShouldPersistTaps="handled">
          <Txt v="h1" color="#FFFFFF" center style={{ marginTop: space.md }}>
            {phase === 'listening' ? 'Listening…' : heard ? 'Got it' : 'What do you need?'}
          </Txt>
          <Txt color="#9FC3EE" center style={{ marginTop: 6, maxWidth: 300 }}>
            {phase === 'listening' ? 'Say the problem and when you need help.' : heard ? 'Check it, then we’ll find your pro.' : 'Tap the mic and say it like you’d tell a friend.'}
          </Txt>

          <View style={{ height: 230, alignItems: 'center', justifyContent: 'center' }}>
            <Rings on={phase === 'listening'} />
            <PressScale onPress={listen} label={phase === 'listening' ? 'Stop listening' : 'Start talking'} style={{ width: 132, height: 132, borderRadius: 66, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
              <Gradient colors={phase === 'listening' ? ['#EF4444', '#B91C1C'] : ['#38BDF8', '#0EA5E9', '#0369A1']} angle={140} />
              <Icon name={phase === 'listening' ? 'stop' : 'mic'} size={phase === 'listening' ? 40 : 52} color="#FFFFFF" />
            </PressScale>
          </View>
          <Wave on={phase === 'listening'} />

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
              placeholderTextColor="#6F8FBF"
              style={{ alignSelf: 'stretch', marginTop: space.md, minHeight: 84, color: '#FFFFFF', fontSize: 17, lineHeight: 24, padding: space.md, borderRadius: radius.lg, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' }}
            />
          ) : text ? (
            <Txt color="#FFFFFF" center style={{ fontSize: 20, lineHeight: 28, fontWeight: '600', marginTop: space.md }}>
              “{text}”
            </Txt>
          ) : null}
          {error ? (
            <Txt v="small" color="#FCA5A5" center style={{ marginTop: space.sm }}>
              {error}
            </Txt>
          ) : null}

          {heard ? (
            <View style={{ alignSelf: 'stretch', marginTop: space.lg, gap: space.sm }}>
              {catId ? (
                <View style={{ backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: radius.lg, padding: space.md, gap: space.sm }}>
                  <Row gap={space.sm}>
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(14,165,233,0.25)', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={category(catId).icon} size={20} color="#7DD3FC" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Txt v="bodyStrong" color="#FFFFFF">
                        {categoryName(catId)}
                      </Txt>
                      <Txt v="small" color="#9FC3EE">
                        {available} verified {available === 1 ? 'pro' : 'pros'} ready · {urgencyLabel(need.urgency, need.emergency)}
                        {night && (need.urgency === 'now' || need.urgency === 'today') ? ' · night' : ''}
                      </Txt>
                    </View>
                    {need.emergency ? (
                      <View style={{ backgroundColor: 'rgba(251,113,133,0.2)', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 }}>
                        <Txt v="tiny" color="#FDA4AF" style={{ fontWeight: '700' }}>
                          URGENT
                        </Txt>
                      </View>
                    ) : null}
                  </Row>
                  {need.alternatives.length ? (
                    <Row wrap gap={6}>
                      <Txt v="tiny" color="#9FC3EE">
                        Not right?
                      </Txt>
                      {[need.categoryId!, ...need.alternatives]
                        .filter((x) => x !== catId)
                        .slice(0, 3)
                        .map((x) => (
                          <Pressable key={x} onPress={() => setPick(x)} style={{ borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
                            <Txt v="tiny" color="#E0F2FE">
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
            </View>
          ) : null}
        </ScrollView>

        {heard ? (
          <View style={{ padding: space.lg, gap: space.sm }}>
            {catId ? (
              <PressScale onPress={go} label="Match me now" style={{ height: 54, borderRadius: radius.lg, backgroundColor: c.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <Icon name="flash" size={18} color="#FFFFFF" />
                <Txt v="bodyStrong" color="#FFFFFF">
                  Match me now
                </Txt>
              </PressScale>
            ) : (
              <PressScale onPress={() => router.replace('/categories')} label="Pick a service" style={{ height: 54, borderRadius: radius.lg, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Txt v="bodyStrong" color="#FFFFFF">
                  Pick a service
                </Txt>
              </PressScale>
            )}
            <Row gap={6} style={{ justifyContent: 'center' }}>
              <Icon name="shield-checkmark" size={13} color="#86EFAC" />
              <Txt v="tiny" color="#9FC3EE">
                Verified pros only · the money is protected
              </Txt>
            </Row>
          </View>
        ) : null}
      </SafeAreaView>
    </View>
  );
}
