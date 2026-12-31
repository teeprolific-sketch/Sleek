/**
 * A month calendar for picking any date: today up to a year ahead. Used by
 * booking ("Pick a date") so customers aren't limited to fixed choices.
 */
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { radius, space, useTheme } from '../theme';
import { Icon, Row, Txt } from './ui';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export function DatePicker({
  value,
  onChange,
  maxDays = 365,
  isOff,
}: {
  value?: Date | null;
  onChange: (d: Date) => void;
  /** How far ahead can be picked. */
  maxDays?: number;
  /** Days that can't be picked (e.g. the artisan doesn't work that day). */
  isOff?: (d: Date) => boolean;
}) {
  const { c } = useTheme();
  const today = startOfDay(new Date());
  const last = new Date(today.getTime() + maxDays * 86_400_000);
  const [month, setMonth] = useState(() => {
    const d = value ?? today;
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const canPrev = month > new Date(today.getFullYear(), today.getMonth(), 1);
  const canNext = new Date(month.getFullYear(), month.getMonth() + 1, 1) <= last;
  const first = month.getDay();
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
  const step = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  return (
    <View style={{ borderWidth: 1, borderColor: c.border, borderRadius: radius.lg, backgroundColor: c.card, padding: space.md, maxWidth: 420 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: space.sm }}>
        <Pressable onPress={() => canPrev && step(-1)} disabled={!canPrev} accessibilityRole="button" accessibilityLabel="Previous month" hitSlop={8} style={{ padding: 6, opacity: canPrev ? 1 : 0.3 }}>
          <Icon name="chevron-back" size={20} color={c.text} />
        </Pressable>
        <Txt v="bodyStrong">
          {MONTHS[month.getMonth()]} {month.getFullYear()}
        </Txt>
        <Pressable onPress={() => canNext && step(1)} disabled={!canNext} accessibilityRole="button" accessibilityLabel="Next month" hitSlop={8} style={{ padding: 6, opacity: canNext ? 1 : 0.3 }}>
          <Icon name="chevron-forward" size={20} color={c.text} />
        </Pressable>
      </Row>
      <Row>
        {WEEKDAYS.map((w, i) => (
          <Txt key={i} v="tiny" muted center style={{ flex: 1 }}>
            {w}
          </Txt>
        ))}
      </Row>
      {weeks.map((week, wi) => (
        <Row key={wi} style={{ marginTop: 4 }}>
          {week.map((d, di) => {
            if (!d) return <View key={di} style={{ flex: 1, height: 40 }} />;
            const off = d < today || d > last || !!isOff?.(d);
            const picked = !!value && sameDay(d, value);
            const isToday = sameDay(d, today);
            return (
              <Pressable
                key={di}
                onPress={() => !off && onChange(d)}
                disabled={off}
                accessibilityRole="button"
                accessibilityState={{ selected: picked, disabled: off }}
                accessibilityLabel={`${d.getDate()} ${MONTHS[d.getMonth()]}${off ? ', not available' : ''}`}
                style={{ flex: 1, height: 40, alignItems: 'center', justifyContent: 'center' }}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: picked ? c.primary : 'transparent',
                    borderWidth: isToday && !picked ? 1 : 0,
                    borderColor: c.primary,
                  }}
                >
                  <Txt v="small" color={picked ? '#FFFFFF' : off ? c.textMuted : c.text} style={{ fontWeight: picked || isToday ? '700' : '500', opacity: off ? 0.4 : 1 }}>
                    {d.getDate()}
                  </Txt>
                </View>
              </Pressable>
            );
          })}
        </Row>
      ))}
    </View>
  );
}
