import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, Row, Txt } from './ui';
import { radius, space, useTheme } from '../theme';

export interface VoiceClip {
  uri: string;
  durationSec: number;
  transcript?: string;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * Record a voice note describing the problem. Production records with the
 * device microphone and Sleek AI transcribes it; the demo simulates the
 * recording (the browser preview has no microphone access).
 */
export function VoiceRecorder({ onDone }: { onDone: (clip: VoiceClip) => void }) {
  const { c } = useTheme();
  const [rec, setRec] = useState(false);
  const [secs, setSecs] = useState(0);
  const t = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => {
    if (t.current) clearInterval(t.current);
  }, []);
  const start = () => {
    setSecs(0);
    setRec(true);
    t.current = setInterval(() => setSecs((x) => Math.min(120, x + 1)), 1000);
  };
  const stop = () => {
    if (t.current) clearInterval(t.current);
    setRec(false);
    const d = Math.max(3, secs);
    onDone({ uri: `voice-${Date.now()}.m4a`, durationSec: d });
  };
  return (
    <Pressable
      onPress={rec ? stop : start}
      accessibilityRole="button"
      accessibilityLabel={rec ? 'Stop recording' : 'Record a voice note'}
      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: radius.md, backgroundColor: rec ? c.danger : c.primarySoft }}
    >
      <Icon name={rec ? 'stop' : 'mic'} size={20} color={rec ? '#fff' : c.primary} />
      <Txt v="bodyStrong" color={rec ? '#fff' : c.primary}>
        {rec ? `Recording ${fmt(secs)} · tap to stop` : 'Voice note'}
      </Txt>
    </Pressable>
  );
}

export function VoiceChip({ clip, onRemove, light }: { clip: { durationSec: number; transcript?: string }; onRemove?: () => void; light?: boolean }) {
  const { c } = useTheme();
  const bars = [6, 12, 9, 16, 11, 7, 14, 10, 5, 12, 8, 15, 9, 6];
  return (
    <Row gap={space.sm} style={{ alignItems: 'center', backgroundColor: light ? 'transparent' : c.primarySoft, borderRadius: radius.md, padding: light ? 0 : space.sm }}>
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="play" size={14} color={c.primaryText} />
      </View>
      <Row gap={2} style={{ alignItems: 'center', flex: 1 }}>
        {bars.map((h, i) => (
          <View key={i} style={{ width: 3, height: h, borderRadius: 2, backgroundColor: c.primary, opacity: 0.7 }} />
        ))}
      </Row>
      <Txt v="small" muted>
        {fmt(clip.durationSec)}
      </Txt>
      {onRemove ? (
        <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel="Remove voice note">
          <Icon name="close-circle" size={20} color={c.textMuted} />
        </Pressable>
      ) : null}
    </Row>
  );
}
