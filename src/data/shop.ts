import type { Artisan, PortfolioItem, ShopProfile, ShopTheme } from '../domain/types';
import { category } from './categories';
import { DEMO_CLIP_MP4, DEMO_CLIP_WEBM } from './demoClip';

/** Colour themes an artisan can pick for their shop page. */
export const SHOP_THEMES: Record<ShopTheme, { label: string; from: string; to: string }> = {
  sky: { label: 'Sky', from: '#38BDF8', to: '#0284C7' },
  ocean: { label: 'Ocean', from: '#0EA5E9', to: '#0B3D91' },
  royal: { label: 'Royal', from: '#3B82F6', to: '#1E3A8A' },
  teal: { label: 'Teal', from: '#2DD4BF', to: '#0F766E' },
  forest: { label: 'Forest', from: '#4ADE80', to: '#15803D' },
  sunset: { label: 'Sunset', from: '#FB923C', to: '#DB2777' },
  rose: { label: 'Rose', from: '#FB7185', to: '#BE185D' },
  violet: { label: 'Violet', from: '#A78BFA', to: '#6D28D9' },
  gold: { label: 'Gold', from: '#FBBF24', to: '#B45309' },
  midnight: { label: 'Midnight', from: '#334155', to: '#0B3D91' },
};
export const THEME_KEYS = Object.keys(SHOP_THEMES) as ShopTheme[];

const h32 = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};

export function shopTheme(a: Pick<Artisan, 'id'> & { shop?: ShopProfile }) {
  const key = a.shop?.theme ?? THEME_KEYS[h32(a.id) % THEME_KEYS.length];
  return { key, ...SHOP_THEMES[key] };
}

// ---------------------------------------------------------------------------
// Demo media. Demo portfolios use "demo:" addresses that are drawn on the fly,
// so nothing large is saved. Every demo picture is labelled as a sample.
// ---------------------------------------------------------------------------

/** Base64 SVG data URI (renders reliably in React Native Web's Image). */
export function svgDataUri(svg: string): string {
  const b64 = btoa(unescape(encodeURIComponent(svg)));
  return `data:image/svg+xml;base64,${b64}`;
}

const esc = (t: string) => t.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

/** A sample "work photo" for the demo: theme colours, a pattern that differs per photo, and a caption. */
export function demoWorkPhoto(categoryId: string, n: number, theme: ShopTheme, caption: string): string {
  const t = SHOP_THEMES[theme];
  const name = esc(category(categoryId).name);
  void caption;
  const pat = n % 4;
  const shapes =
    pat === 0
      ? Array.from({ length: 6 }, (_, r) => Array.from({ length: 8 }, (_, col) => `<rect x="${col * 100 + 6}" y="${r * 100 + 6}" width="88" height="88" rx="6" fill="#fff" opacity="${0.06 + ((r + col) % 3) * 0.05}"/>`).join('')).join('')
      : pat === 1
        ? Array.from({ length: 7 }, (_, i) => `<circle cx="${120 + i * 95}" cy="${200 + (i % 2) * 140}" r="${60 + (i % 3) * 25}" fill="#fff" opacity="0.12"/>`).join('')
        : pat === 2
          ? Array.from({ length: 12 }, (_, i) => `<rect x="${i * 80 - 200}" y="-50" width="36" height="800" fill="#fff" opacity="0.1" transform="rotate(25 400 300)"/>`).join('')
          : `<rect x="70" y="110" width="300" height="300" rx="20" fill="#fff" opacity="0.14"/><rect x="430" y="110" width="300" height="300" rx="20" fill="#fff" opacity="0.24"/><text x="220" y="450" text-anchor="middle" font-family="Arial" font-size="26" fill="#fff" opacity="0.9">BEFORE</text><text x="580" y="450" text-anchor="middle" font-family="Arial" font-size="26" fill="#fff">AFTER</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.from}"/><stop offset="1" stop-color="${t.to}"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/>${shapes}<text x="400" y="330" text-anchor="middle" font-family="Arial" font-size="40" font-weight="700" fill="#fff" opacity="0.92">${name}</text><rect x="24" y="24" width="176" height="40" rx="20" fill="#000" opacity="0.35"/><text x="112" y="51" text-anchor="middle" font-family="Arial" font-size="18" fill="#fff">Sample photo</text></svg>`;
  return svgDataUri(svg);
}

let clipUrl: string | null = null;
/** The demo work video (web: a blob URL; it plays in the browser). */
function demoClipUrl(): string | null {
  // Browsers only (the web demo). Native builds play real recordings, not the demo clip.
  if (typeof document === 'undefined' || typeof URL?.createObjectURL !== 'function') return null;
  if (clipUrl) return clipUrl;
  const webm = document.createElement('video').canPlayType('video/webm') !== '';
  const bin = atob(webm ? DEMO_CLIP_WEBM : DEMO_CLIP_MP4);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  clipUrl = URL.createObjectURL(new Blob([bytes], { type: webm ? 'video/webm' : 'video/mp4' }));
  return clipUrl;
}

/** Resolves a portfolio address to something an Image or video can show. */
export function mediaSrc(item: Pick<PortfolioItem, 'uri' | 'kind' | 'caption' | 'categoryId'>, theme: ShopTheme): string | null {
  if (item.uri.startsWith('demo:photo:')) {
    const [, , cat, n] = item.uri.split(':');
    return demoWorkPhoto(cat, Number(n) || 0, theme, item.caption);
  }
  if (item.uri.startsWith('demo:video')) return demoClipUrl();
  return item.uri;
}

const CAPTIONS = ['Finished job', 'Before and after', 'Neat and tidy finish', 'Happy customer', 'Detail work', 'Job done right'];

/** A demo shop for seeded artisans: theme, tagline and 4–5 pieces of work (one is a video). */
export function demoShop(a: Pick<Artisan, 'id' | 'area' | 'skills' | 'yearsExperience'>): ShopProfile {
  const cats = a.skills.filter((k) => k.status === 'approved').map((k) => k.categoryId);
  const main = cats[0] ?? a.skills[0]?.categoryId ?? 'handyman';
  const seed = h32(a.id);
  const count = 4 + (seed % 2);
  const today = Math.floor(Date.now() / 86_400_000) * 86_400_000;
  const at = new Date(today - (seed % 40) * 86_400_000).toISOString();
  const portfolio: PortfolioItem[] = Array.from({ length: count }, (_, i) => {
    const cat = cats[i % Math.max(1, cats.length)] ?? main;
    if (i === 1) return { id: `pf_${a.id}_${i}`, kind: 'video', uri: 'demo:video', caption: 'Work in progress', categoryId: cat, durationSec: 6, at };
    return { id: `pf_${a.id}_${i}`, kind: 'photo', uri: `demo:photo:${cat}:${(seed + i) % 4}`, caption: `${CAPTIONS[(seed + i) % CAPTIONS.length]} · ${a.area}`, categoryId: cat, at };
  });
  const lines = [`${category(main).name} you can trust in ${a.area}`, `${a.yearsExperience} years of neat, honest ${category(main).name.toLowerCase()} work`, 'On time, clean finish, fair price', `Serving ${a.area} and nearby areas`];
  return { theme: THEME_KEYS[seed % THEME_KEYS.length], tagline: lines[seed % lines.length], portfolio };
}

export const MAX_PORTFOLIO = 30;
export const MAX_PORTFOLIO_VIDEO_SEC = 90;
