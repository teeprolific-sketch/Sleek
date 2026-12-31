import type { TintName } from '../theme';
import { TRADE_PHOTO_IDS } from './tradePhotos';

/**
 * Photos used across the app: services, packages, onboarding and the demo
 * artisans. These are free-licence placeholders (Unsplash licence) until Sleek's
 * own shoots of real Sleek artisans at work are ready: swap an id here and every
 * screen updates. Any key without a photo falls back to a branded gradient with
 * an icon, so nothing ever looks broken offline.
 *
 * The phone apps ship every photo inside the app (assets/photos, see
 * photoSource.ts), so they show with no network. EXPO_PUBLIC_PHOTO_BASE
 * (optional) serves the same photos from Sleek's own storage instead of
 * Unsplash for anything not bundled: `${base}/${id}.jpg`.
 */
const BASE = process.env.EXPO_PUBLIC_PHOTO_BASE;

const IDS: Record<string, string> = {
  // Services
  'svc.movers': 'photo-1600518464441-9154a4dea21b',
  'svc.electrician': 'photo-1621905251189-08b45d6a269e',
  'svc.generator': 'photo-1486262715619-67b85e0b08d3',
  'svc.carpenter': 'photo-1504148455328-c376907d081c',
  'svc.mechanic': 'photo-1619642751034-765dfdf7c58e',
  'svc.cleaning': 'photo-1581578731548-c64695cc6952',
  'svc.tailor': 'photo-1452860606245-08befc0ff44b',
  'svc.plumber': 'photo-1607472586893-edb57bdc0e39',
  'svc.hair': 'photo-1605497788044-5a32c7078486',
  'svc.painter': 'photo-1562259949-e8e7689d7828',
  'svc.makeup': 'photo-1487412947147-5cebf100ffc2',
  // Moments and packages
  'moment.moved': 'photo-1600566753086-00f18fb6b3ea',
  'moment.owambe': 'photo-1530103862676-de8c9debad1d',
  // Sleek's own photos (sleek-…): shipped in the app, never fetched from Unsplash.
  'moment.oblee': 'sleek-party',
  'moment.event_setup': 'photo-1519167758481-83f550bb49b3',
  'moment.event_food': 'photo-1555244162-803834f70033',
  // Onboarding and sign-up
  'onb.artisan': 'sleek-plumber',
  'onb.skill': 'photo-1621905251189-08b45d6a269e',
  'onb.protect': 'photo-1600880292089-90a7e086ee0c',
  'onb.track': 'photo-1568605114967-8130f3a36994',
  'onb.services': 'photo-1586528116311-ad8dd3c8310d',
  'onb.customer': 'photo-1609220136736-443140cffec6',
  // Proof-of-work guide: good (face visible, at work) and bad (no face)
  'proof.example1': 'photo-1621905251918-48416bd8575a',
  'proof.example2': 'photo-1581578731548-c64695cc6952',
  'proof.example3': 'photo-1504148455328-c376907d081c',
  // Demo artisans, teams and agencies
  'pro.art_tunde': 'photo-1522529599102-193c0d76b5b6',
  'pro.art_chioma': 'photo-1531123897727-8f129e1688ce',
  'pro.art_emeka': 'photo-1621905252507-b35492cc74b4',
  'pro.art_bisi': 'photo-1589156280159-27698a70f29e',
  'pro.art_kelechi': 'photo-1531384441138-2736e62e0919',
  'pro.art_grace': 'photo-1581578731548-c64695cc6952',
  'pro.art_brightclean': 'photo-1628177142898-93e36e4e3a50',
  'pro.art_buildpro': 'photo-1504307651254-35680f356dfd',
  'pro.art_swiftmove': 'photo-1600518464441-9154a4dea21b',
  'pro.art_glamsquad': 'photo-1487412947147-5cebf100ffc2',
  'pro.art_autofix': 'photo-1619642751034-765dfdf7c58e',
  'pro.art_homecare': 'photo-1621905251189-08b45d6a269e',
  'pro.art_eventhub': 'photo-1530103862676-de8c9debad1d',
  'pro.art_bayo': 'photo-1583394293214-28ded15ee548',
  // One for every trade: 'cat.<category id>'
  ...Object.fromEntries(Object.entries(TRADE_PHOTO_IDS).map(([cat, id]) => [`cat.${cat}`, `photo-${id}`])),
};

/** A build can ship the photos inline (the offline web demo sets window.__SLEEK_PHOTOS before the app loads). */
const INLINE = (globalThis as { __SLEEK_PHOTOS?: Record<string, string> }).__SLEEK_PHOTOS;

export function photoUrlFor(id: string, w = 800): string {
  if (INLINE?.[id]) return INLINE[id];
  if (BASE) return `${BASE}/${id}.jpg`;
  // Sleek's own photos ship inside the app only.
  return id.startsWith('sleek-') ? '' : `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;
}

export const PHOTOS: Record<string, string | undefined> = Object.fromEntries(Object.entries(IDS).map(([k, id]) => [k, photoUrlFor(id)]));

/** Every distinct photo id (for bundling them into a build). */
export const PHOTO_IDS = [...new Set(Object.values(IDS))];

/** The photo id behind a key ('cat.dj' → 'photo-…'). */
export const photoIdFor = (key?: string): string | undefined => (key ? IDS[key] : undefined);

/** URL for a photo key; pass a width for smaller copies (thumbnails). */
export function photoUrl(key?: string, w?: number): string | undefined {
  if (!key) return undefined;
  if (w && IDS[key]) return photoUrlFor(IDS[key], w);
  return PHOTOS[key];
}

/** The photo key for a trade (every trade has one). */
export const tradePhotoKey = (categoryId: string): string | undefined => (IDS[`cat.${categoryId}`] ? `cat.${categoryId}` : undefined);

/** Tint used for the fallback gradient and icon colour of each photo key. */
export type PhotoTint = TintName;
