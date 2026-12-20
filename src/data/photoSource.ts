import type { ImageSourcePropType } from 'react-native';
import { BUNDLED_PHOTOS } from './bundledPhotos';
import { photoIdFor, photoUrl } from './photos';

/** The offline web demo carries its photos inline (window.__SLEEK_PHOTOS). */
const INLINE = (globalThis as { __SLEEK_PHOTOS?: Record<string, string> }).__SLEEK_PHOTOS;

/**
 * Image source for a photo key: the copy shipped inside the app first (no
 * network needed), then Sleek's photo storage / Unsplash.
 */
export function photoSource(key?: string, w?: number): ImageSourcePropType | undefined {
  const id = photoIdFor(key);
  if (id && INLINE?.[id]) return { uri: INLINE[id] };
  if (id && BUNDLED_PHOTOS[id]) return BUNDLED_PHOTOS[id];
  const uri = photoUrl(key, w);
  return uri ? { uri } : undefined;
}
