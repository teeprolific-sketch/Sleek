/**
 * Small, calm charts for the app (react-native-svg, same on iOS, Android and web).
 * One hue per chart, the latest point highlighted, a hairline grid, and tap a
 * bar or point to read its exact value. No dual axes, no numbers on every mark.
 */
import React, { useState } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { radius, space, useTheme } from '../theme';
import { Icon, Row, Txt } from './ui';

export interface Point {
  label: string;
  value: number | null;
}

function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(0);
  return [w, (e) => setW(Math.round(e.nativeEvent.layout.width))];
}

/** Big number on top, change against the point before it. */
export function ChartHeader({ title, value, delta, deltaLabel }: { title: string; value: string; delta?: number | null; deltaLabel?: string }) {
  const { c } = useTheme();
  const up = (delta ?? 0) >= 0;
  return (
    <View style={{ marginBottom: space.md }}>
      <Txt v="small" muted>
        {title}
      </Txt>
      <Row gap={space.sm} style={{ alignItems: 'baseline', marginTop: 2 }}>
        <Txt v="h1">{value}</Txt>
        {delta != null && Number.isFinite(delta) ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: up ? c.tints.green.bg : c.dangerSoft, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 }}>
            <Icon name={up ? 'trending-up' : 'trending-down'} size={13} color={up ? c.tints.green.fg : c.danger} />
            <Txt v="tiny" color={up ? c.tints.green.fg : c.danger}>
              {`${up ? '+' : ''}${Math.round(delta * 100)}%`}
            </Txt>
          </View>
        ) : null}
        {deltaLabel ? (
          <Txt v="tiny" muted>
            {deltaLabel}
          </Txt>
        ) : null}
      </Row>
    </View>
  );
}

/**
 * Vertical bars from a shared baseline. The last bar (now) is full colour,
 * the rest a lighter step of the same hue. Tap a bar to show its value.
 */
export function BarChart({ data, format, height = 150, color }: { data: Point[]; format: (v: number) => string; height?: number; color?: string }) {
  const { c } = useTheme();
  const [w, onLayout] = useWidth();
  const [sel, setSel] = useState<number>(data.length - 1);
  const hue = color ?? c.primary;
  const max = Math.max(1, ...data.map((d) => d.value ?? 0));
  const top = 8;
  const plotH = height - top;
  const slot = data.length ? w / data.length : 0;
  const barW = Math.max(10, Math.min(28, slot * 0.46));
  const r = Math.min(6, barW / 2);
  const shown = data[sel];
  return (
    <View>
      <Row style={{ justifyContent: 'space-between', marginBottom: space.sm }}>
        <Txt v="small" muted>
          {shown?.label}
        </Txt>
        <Txt v="small" style={{ fontWeight: '700' }}>
          {shown && shown.value != null ? format(shown.value) : '—'}
        </Txt>
      </Row>
      <View onLayout={onLayout} style={{ height }}>
        {w > 0 ? (
          <Svg width={w} height={height}>
            <Defs>
              <LinearGradient id="barOn" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={hue} stopOpacity={1} />
                <Stop offset="1" stopColor={hue} stopOpacity={0.78} />
              </LinearGradient>
            </Defs>
            {[0.25, 0.5, 0.75].map((f) => (
              <Line key={f} x1={0} x2={w} y1={top + plotH * (1 - f)} y2={top + plotH * (1 - f)} stroke={c.border} strokeWidth={1} strokeDasharray="2 5" />
            ))}
            <Line x1={0} x2={w} y1={height - 0.5} y2={height - 0.5} stroke={c.border} strokeWidth={1} />
            {data.map((d, i) => {
              const v = d.value ?? 0;
              const h = v > 0 ? Math.max(r * 2, (v / max) * (plotH - 4)) : 3;
              const x = i * slot + (slot - barW) / 2;
              const y = height - h;
              const on = i === sel;
              // Rounded top, square foot on the baseline.
              const path = `M${x},${height} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + barW - r},${y} Q${x + barW},${y} ${x + barW},${y + r} L${x + barW},${height} Z`;
              return <Path key={d.label} d={path} fill={v > 0 ? (on ? 'url(#barOn)' : hue) : c.border} fillOpacity={v > 0 && !on ? 0.28 : 1} />;
            })}
          </Svg>
        ) : null}
        {/* Hit targets: the whole column, wider than the bar. */}
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row' }}>
          {data.map((d, i) => (
            <Pressable key={d.label} onPress={() => setSel(i)} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`${d.label}: ${d.value != null ? format(d.value) : 'nothing'}`} />
          ))}
        </View>
      </View>
      <Row style={{ marginTop: 6 }}>
        {data.map((d, i) => (
          <Txt key={d.label} v="tiny" center style={{ flex: 1, fontWeight: i === sel ? '700' : '400' }} color={i === sel ? c.text : c.textMuted}>
            {d.label}
          </Txt>
        ))}
      </Row>
    </View>
  );
}

/**
 * A 2px line with a soft fill below and 8px points, on a fixed scale (min..max).
 * Gaps (null) break the line. Tap a point to show its value.
 */
export function LineChart({ data, min, max, format, height = 130, color, ticks = [] }: { data: Point[]; min: number; max: number; format: (v: number) => string; height?: number; color?: string; ticks?: number[] }) {
  const { c } = useTheme();
  const [w, onLayout] = useWidth();
  const lastIdx = data.map((d) => d.value != null).lastIndexOf(true);
  const [sel, setSel] = useState<number>(Math.max(0, lastIdx));
  const hue = color ?? c.primary;
  const pad = 10;
  const slot = data.length ? w / data.length : 0;
  const xOf = (i: number) => i * slot + slot / 2;
  const yOf = (v: number) => pad + (height - pad * 2) * (1 - (Math.min(max, Math.max(min, v)) - min) / (max - min || 1));
  // Line segments between consecutive known points.
  const segs: { x: number; y: number }[][] = [];
  let cur: { x: number; y: number }[] = [];
  data.forEach((d, i) => {
    if (d.value == null) {
      if (cur.length) segs.push(cur);
      cur = [];
    } else cur.push({ x: xOf(i), y: yOf(d.value) });
  });
  if (cur.length) segs.push(cur);
  const linePath = (pts: { x: number; y: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ');
  const shown = data[sel];
  return (
    <View>
      <Row style={{ justifyContent: 'space-between', marginBottom: space.sm }}>
        <Txt v="small" muted>
          {shown?.label}
        </Txt>
        <Txt v="small" style={{ fontWeight: '700' }}>
          {shown && shown.value != null ? format(shown.value) : 'No reviews'}
        </Txt>
      </Row>
      <View onLayout={onLayout} style={{ height }}>
        {w > 0 ? (
          <Svg width={w} height={height}>
            <Defs>
              <LinearGradient id="lineFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={hue} stopOpacity={0.16} />
                <Stop offset="1" stopColor={hue} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {ticks.map((t) => (
              <Line key={t} x1={0} x2={w} y1={yOf(t)} y2={yOf(t)} stroke={c.border} strokeWidth={1} strokeDasharray="2 5" />
            ))}
            {segs.map((pts, k) =>
              pts.length > 1 ? <Path key={`f${k}`} d={`${linePath(pts)} L${pts[pts.length - 1].x},${height} L${pts[0].x},${height} Z`} fill="url(#lineFill)" /> : null,
            )}
            {segs.map((pts, k) => (pts.length > 1 ? <Path key={`l${k}`} d={linePath(pts)} stroke={hue} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null))}
            {sel >= 0 && data[sel]?.value != null ? <Line x1={xOf(sel)} x2={xOf(sel)} y1={yOf(data[sel].value!)} y2={height} stroke={hue} strokeOpacity={0.35} strokeWidth={1} /> : null}
            {data.map((d, i) =>
              d.value != null ? <Circle key={d.label} cx={xOf(i)} cy={yOf(d.value)} r={i === sel ? 6 : 4} fill={i === sel ? hue : c.card} stroke={i === sel ? c.card : hue} strokeWidth={2} /> : null,
            )}
          </Svg>
        ) : null}
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row' }}>
          {data.map((d, i) => (
            <Pressable key={d.label} onPress={() => setSel(i)} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`${d.label}: ${d.value != null ? format(d.value) : 'no reviews'}`} />
          ))}
        </View>
      </View>
      <Row style={{ marginTop: 6 }}>
        {data.map((d, i) => (
          <Txt key={d.label} v="tiny" center style={{ flex: 1, fontWeight: i === sel ? '700' : '400' }} color={i === sel ? c.text : c.textMuted}>
            {d.label}
          </Txt>
        ))}
      </Row>
    </View>
  );
}

/** A labelled progress meter: thin rounded track, value at the right. */
export function Meter({ label, value, max, color }: { label: string; value: number; max: number; color?: string }) {
  const { c } = useTheme();
  const f = Math.max(0, Math.min(1, value / (max || 1)));
  return (
    <View style={{ marginBottom: space.md }}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
        <Txt v="small" style={{ flex: 1 }}>
          {label}
        </Txt>
        <Txt v="small" style={{ fontWeight: '700' }}>
          {value.toFixed(1)}
          <Txt v="small" muted>{` / ${max}`}</Txt>
        </Txt>
      </Row>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: c.surfaceAlt, overflow: 'hidden' }}>
        <View style={{ width: `${f * 100}%`, height: 8, borderRadius: 4, backgroundColor: color ?? c.primary }} />
      </View>
    </View>
  );
}
