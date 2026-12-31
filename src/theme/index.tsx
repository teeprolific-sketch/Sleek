import React, { createContext, useContext, useMemo } from 'react';
import { useStore } from '../store';

/** Brand: Sky blue #0EA5E9, Deep blue #0B3D91, White #FFFFFF. */
export const brand = {
  sky: '#0EA5E9',
  skyDark: '#0284C7',
  deep: '#0B3D91',
  white: '#FFFFFF',
};

export type ThemeName = 'white' | 'black' | 'blue';

export interface Palette {
  name: ThemeName;
  scheme: 'light' | 'dark';
  bg: string;
  surface: string;
  surfaceAlt: string;
  card: string;
  border: string;
  text: string;
  textMuted: string;
  textInverse: string;
  primary: string; // main action colour
  primaryText: string; // text on primary
  primarySoft: string; // tinted background for secondary actions/badges
  primaryStrong: string; // text/icons placed on primarySoft
  accent: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  neutralSoft: string;
  overlay: string;
  tabBar: string;
  /** Strong feature cards (Ugent, balance, referrals). */
  heroBg: string;
  heroText: string;
  heroMuted: string;
  heroAccent: string; // icon circle / highlight on hero cards
  heroAccentText: string;
  /** Logo colours for this theme. */
  logoMark: string;
  logoWord: string;
  star: string;
  /** Colourful accents for service tiles, icons and chips (background + foreground). */
  tints: Record<TintName, { bg: string; fg: string }>;
  /** Brand gradient for hero cards and buttons (deep → sky). */
  gradient: [string, string];
}

export type TintName = 'sky' | 'deep' | 'gold' | 'coral' | 'violet' | 'teal' | 'green' | 'rose';
const LIGHT_TINTS: Record<TintName, { bg: string; fg: string }> = {
  sky: { bg: '#E3F4FD', fg: '#0284C7' },
  deep: { bg: '#E3EBF8', fg: '#0B3D91' },
  gold: { bg: '#FEF3D8', fg: '#B7791F' },
  coral: { bg: '#FFE9E3', fg: '#E0532F' },
  violet: { bg: '#EEEAFE', fg: '#6D4AE6' },
  teal: { bg: '#DDF6F1', fg: '#0F9C8A' },
  green: { bg: '#E3F6E8', fg: '#16A34A' },
  rose: { bg: '#FDE8EF', fg: '#D23B6E' },
};
const DARK_TINTS: Record<TintName, { bg: string; fg: string }> = {
  sky: { bg: '#0B2533', fg: '#7DD3FC' },
  deep: { bg: '#101B33', fg: '#93B4F0' },
  gold: { bg: '#2D2208', fg: '#FCD34D' },
  coral: { bg: '#2E140E', fg: '#FDA48E' },
  violet: { bg: '#1E1736', fg: '#C4B5FD' },
  teal: { bg: '#0A2622', fg: '#5EEAD4' },
  green: { bg: '#0E2A1B', fg: '#86EFAC' },
  rose: { bg: '#2E1220', fg: '#F9A8C5' },
};

/**
 * White (default): neutral greys carry the interface; the brand blues are kept for
 * actions, links, selection, the active tab and the logo, so they stand out.
 */
const GREY = {
  50: '#F4F7FB', // page background (cool, slightly blue)
  100: '#EEF2F8', // soft fills: segments, soft cards, neutral pills
  150: '#E6ECF4', // icon circles, secondary buttons
  200: '#E1E7EF', // borders
  400: '#9AA1AC',
  500: '#6B7280', // muted text
  700: '#374151',
  900: '#111827', // main text
};
export const white: Palette = {
  name: 'white',
  scheme: 'light',
  bg: GREY[50],
  surface: '#FFFFFF',
  surfaceAlt: GREY[100],
  card: '#FFFFFF',
  border: GREY[200],
  text: GREY[900],
  textMuted: GREY[500],
  textInverse: '#FFFFFF',
  primary: brand.sky,
  primaryText: '#FFFFFF',
  primarySoft: '#EAF6FD',
  primaryStrong: '#0369A1',
  accent: brand.deep,
  success: '#15803D',
  successSoft: '#E7F7EC',
  warning: '#B45309',
  warningSoft: '#FDF3E1',
  danger: '#B91C1C',
  dangerSoft: '#FDECEC',
  info: GREY[700],
  infoSoft: GREY[100],
  neutralSoft: GREY[150],
  overlay: 'rgba(17,24,39,0.45)',
  tabBar: '#FFFFFF',
  heroBg: brand.deep, // feature cards: deep brand blue (drawn as a deep → sky gradient)
  heroText: '#FFFFFF',
  heroMuted: '#C7DBF7',
  heroAccent: brand.sky,
  heroAccentText: '#FFFFFF',
  logoMark: brand.sky,
  logoWord: brand.deep,
  star: '#F59E0B',
  tints: LIGHT_TINTS,
  gradient: [brand.deep, brand.sky],
};

/** Black — only black, white and a very light sky blue. */
const LIGHT_SKY = '#7DD3FC';
export const black: Palette = {
  name: 'black',
  scheme: 'dark',
  bg: '#000000',
  surface: '#0D0D0D',
  surfaceAlt: '#121212',
  card: '#080808',
  border: '#262626',
  text: '#FFFFFF',
  textMuted: '#A3A3A3',
  textInverse: '#000000',
  primary: LIGHT_SKY,
  primaryText: '#000000',
  primarySoft: '#121212',
  primaryStrong: LIGHT_SKY,
  accent: LIGHT_SKY,
  success: '#4ADE80',
  successSoft: '#0E2A1B',
  warning: '#FBBF24',
  warningSoft: '#2D2108',
  danger: '#F87171',
  dangerSoft: '#2E1013',
  info: LIGHT_SKY,
  infoSoft: '#121212',
  neutralSoft: '#121212',
  overlay: 'rgba(0,0,0,0.75)',
  tabBar: '#000000',
  heroBg: '#121212',
  heroText: '#FFFFFF',
  heroMuted: '#A3A3A3',
  heroAccent: LIGHT_SKY,
  heroAccentText: '#000000',
  logoMark: LIGHT_SKY,
  logoWord: '#FFFFFF',
  star: LIGHT_SKY,
  tints: DARK_TINTS,
  gradient: ['#0B2A5E', '#0369A1'],
};

/** Blue — the brand-forward look: deep blue text and hero cards on neutral grey. */
export const blue: Palette = {
  name: 'blue',
  scheme: 'light',
  bg: '#F7F8FA',
  surface: '#FFFFFF',
  surfaceAlt: '#F1F2F4',
  card: '#FFFFFF',
  border: '#E2E4E8',
  text: '#0B3D91',
  textMuted: '#4A6285',
  textInverse: '#FFFFFF',
  primary: brand.sky,
  primaryText: '#FFFFFF',
  primarySoft: '#E0F2FE',
  primaryStrong: '#0B3D91',
  accent: brand.deep,
  success: '#15803D',
  successSoft: '#DCFCE7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#B91C1C',
  dangerSoft: '#FEE2E2',
  info: '#0369A1',
  infoSoft: '#E0F2FE',
  neutralSoft: '#EAECEF',
  overlay: 'rgba(17,24,39,0.45)',
  tabBar: '#FFFFFF',
  heroBg: brand.deep,
  heroText: '#FFFFFF',
  heroMuted: '#BFE6FB',
  heroAccent: brand.sky,
  heroAccentText: '#FFFFFF',
  logoMark: brand.sky,
  logoWord: brand.deep,
  star: '#F59E0B',
  tints: LIGHT_TINTS,
  gradient: [brand.deep, brand.sky],
};

export const THEMES: Record<ThemeName, Palette> = { white, black, blue };
export const DEFAULT_THEME: ThemeName = 'white';

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 14, lg: 18, xl: 24, xxl: 28, pill: 999 };
export const font = {
  display: { fontSize: 30, fontWeight: '800' as const, letterSpacing: -0.8, lineHeight: 36 },
  h1: { fontSize: 26, fontWeight: '800' as const, letterSpacing: -0.5 },
  h2: { fontSize: 20, fontWeight: '700' as const },
  h3: { fontSize: 17, fontWeight: '700' as const },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 21 },
  bodyStrong: { fontSize: 15, fontWeight: '600' as const },
  small: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  tiny: { fontSize: 11, fontWeight: '600' as const, letterSpacing: 0.3 },
};

interface ThemeCtx {
  c: Palette;
  mode: ThemeName;
  isDark: boolean;
}

const Ctx = createContext<ThemeCtx>({ c: white, mode: DEFAULT_THEME, isDark: false });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const stored = useStore((s) => s.settings.themeMode);
  const mode: ThemeName = stored && stored in THEMES ? stored : DEFAULT_THEME;
  const value = useMemo(() => ({ c: THEMES[mode], mode, isDark: THEMES[mode].scheme === 'dark' }), [mode]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme() {
  return useContext(Ctx);
}
export * from './layout';
