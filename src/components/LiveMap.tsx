import React, { useMemo } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Circle, Defs, G, Path, Rect, Stop, LinearGradient as SvgLinear, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../theme';
import { initials } from '../utils/format';

const FONT = Platform.OS === 'web' ? 'Inter, -apple-system, "Segoe UI", Roboto, sans-serif' : undefined;
const W = 360;
const H = 440;

/** Three route shapes on the street grid (start bottom-left, home top-right). */
const ROUTES: [number, number][][] = [
  [[62, 372], [62, 300], [150, 300], [150, 196], [238, 196], [238, 112], [296, 112]],
  [[70, 380], [150, 380], [150, 300], [238, 300], [238, 196], [296, 196], [296, 104]],
  [[58, 360], [58, 252], [150, 252], [150, 150], [262, 150], [262, 96], [300, 96]],
];

function hash(s: string): number {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

function along(route: [number, number][], t: number): [number, number] {
  const seg = route.slice(1).map((p, i) => Math.hypot(p[0] - route[i][0], p[1] - route[i][1]));
  let d = Math.min(1, Math.max(0, t)) * seg.reduce((a, b) => a + b, 0);
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i]) {
      const k = seg[i] ? d / seg[i] : 0;
      return [route[i][0] + (route[i + 1][0] - route[i][0]) * k, route[i][1] + (route[i + 1][1] - route[i][1]) * k];
    }
    d -= seg[i];
  }
  return route[route.length - 1];
}

/** Points of the route still to travel (from t to the end). */
function remaining(route: [number, number][], t: number): [number, number][] {
  const seg = route.slice(1).map((p, i) => Math.hypot(p[0] - route[i][0], p[1] - route[i][1]));
  const total = seg.reduce((a, b) => a + b, 0);
  let d = t * total;
  let i = 0;
  while (i < seg.length && d > seg[i]) {
    d -= seg[i];
    i += 1;
  }
  return [along(route, t), ...route.slice(i + 1)];
}

const pathOf = (pts: [number, number][]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');

/**
 * Live job map. Draws a stylised street map (no map tiles: light on data and
 * works offline) with the route, the pro moving along it and the job address.
 * Production swaps the backdrop for the maps provider's tiles; the pins, route
 * and ETA logic stay the same.
 */
export function LiveMap({ seed, progress, mover, moverColor, fromLabel, toLabel, moverIsMe, height = H }: { seed: string; progress: number; mover: string; moverColor: string; fromLabel: string; toLabel: string; moverIsMe?: boolean; height?: number }) {
  const { c, isDark } = useTheme();
  const route = ROUTES[hash(seed) % ROUTES.length];
  const [mx, my] = along(route, progress);
  const left = useMemo(() => pathOf(remaining(route, progress)), [route, progress]);
  const done = pathOf(route);
  const end = route[route.length - 1];
  const start = route[0];
  const land = isDark ? '#0E1A2E' : '#EEF2F6';
  const block = isDark ? '#132339' : '#E2E8F0';
  const road = isDark ? '#1E3350' : '#FFFFFF';
  const park = isDark ? '#12352A' : '#D7F0E0';
  const water = isDark ? '#0B2A4A' : '#CDE9FB';
  const label = isDark ? '#6B86AD' : '#8A9AB0';

  const cols = [62, 150, 238, 296];
  const rows = [104, 150, 196, 252, 300, 380];
  return (
    <View style={{ height, overflow: 'hidden', backgroundColor: land }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
        <Defs>
          <SvgLinear id="route" x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0" stopColor="#0EA5E9" />
            <Stop offset="1" stopColor="#0B3D91" />
          </SvgLinear>
        </Defs>
        <Rect x={0} y={0} width={W} height={H} fill={land} />
        {/* Lagoon */}
        <Path d={`M0 ${H - 40} C 90 ${H - 70}, 170 ${H - 10}, 260 ${H - 34} S ${W} ${H - 60}, ${W} ${H - 50} L ${W} ${H} L 0 ${H} Z`} fill={water} />
        <Path d="M300 0 C 320 40, 352 60, 360 64 L 360 0 Z" fill={water} />
        {/* City blocks */}
        {cols.slice(0, -1).map((x, i) =>
          rows.slice(0, -1).map((y, j) => (
            <Rect key={`${i}-${j}`} x={x + 9} y={y + 9} width={cols[i + 1] - x - 18} height={rows[j + 1] - y - 18} rx={6} fill={(i + j) % 5 === 2 ? park : block} />
          )),
        )}
        {/* Roads */}
        <G stroke={road} strokeLinecap="round">
          {cols.map((x) => (
            <Path key={`c${x}`} d={`M${x} 0 L${x} ${H}`} strokeWidth={x === 150 ? 12 : 8} />
          ))}
          {rows.map((y) => (
            <Path key={`r${y}`} d={`M0 ${y} L${W} ${y}`} strokeWidth={y === 196 ? 12 : 8} />
          ))}
          <Path d={`M0 40 L${W} 18`} strokeWidth={6} />
        </G>
        <SvgText fontFamily={FONT} x={244} y={214} fontSize={9} fill={label} fontWeight="600" transform="rotate(90 244 214)">
          HERBERT MACAULAY WAY
        </SvgText>
        <SvgText fontFamily={FONT} x={160} y={191} fontSize={9} fill={label} fontWeight="600">
          IKORODU ROAD
        </SvgText>

        {/* Route: travelled (faint) and still to go (bold) */}
        <Path d={done} stroke="#0EA5E9" strokeOpacity={0.25} strokeWidth={6} fill="none" strokeLinejoin="round" />
        <Path d={left} stroke="#0B3D91" strokeOpacity={0.18} strokeWidth={13} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        <Path d={left} stroke="url(#route)" strokeWidth={6} fill="none" strokeLinejoin="round" strokeLinecap="round" />

        {/* Start area */}
        <Circle cx={start[0]} cy={start[1]} r={6} fill={c.card} stroke="#0EA5E9" strokeWidth={3} />
        <SvgText fontFamily={FONT} x={start[0] + 12} y={start[1] + 18} fontSize={11} fill={label} fontWeight="700">
          {fromLabel.toUpperCase()}
        </SvgText>

        {/* Destination: the job address */}
        <G>
          <Circle cx={end[0]} cy={end[1]} r={26} fill="#0EA5E9" opacity={0.14} />
          <Path d={`M${end[0]} ${end[1] + 4} l-13 -17 a16 16 0 1 1 26 0 z`} fill="#0B3D91" />
          <Circle cx={end[0]} cy={end[1] - 19} r={6} fill="#FFFFFF" />
          <SvgText fontFamily={FONT} x={end[0]} y={end[1] + 22} fontSize={11} fill={isDark ? '#CFE3FF' : '#0B3D91'} fontWeight="700" textAnchor="middle">
            {toLabel}
          </SvgText>
        </G>

        {/* The pro, moving */}
        <G>
          <Circle cx={mx} cy={my} r={24} fill={moverColor} opacity={0.18} />
          <Circle cx={mx} cy={my} r={17} fill={moverColor} stroke="#FFFFFF" strokeWidth={3} />
          <SvgText fontFamily={FONT} x={mx} y={my + 4} fontSize={11} fontWeight="bold" fill="#FFFFFF" textAnchor="middle">
            {moverIsMe ? 'YOU' : initials(mover)}
          </SvgText>
        </G>
      </Svg>
    </View>
  );
}
