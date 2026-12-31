import { createContext, useContext } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

/**
 * Web app layout. Phones (and narrow browser windows) get the app as it is;
 * from WIDE_MIN up on the web, screens switch to a desktop layout: a top
 * navigation bar instead of bottom tabs, content centred at a readable width,
 * and grids instead of single columns.
 */
export const WIDE_MIN = 960;
/** Home and other grid pages. */
export const PAGE_MAX = 1200;
/** Forms, chats, details: easier to read than full width. */
export const READ_MAX = 760;

export function useWide(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= WIDE_MIN;
}

/** How many columns of at least `min` px fit in the page (between 1 and `max`). */
export function useColumns(min: number, max: number, page = PAGE_MAX): number {
  const { width } = useWindowDimensions();
  const wide = Platform.OS === 'web' && width >= WIDE_MIN;
  if (!wide) return 1;
  return Math.max(1, Math.min(max, Math.floor((Math.min(width, page) - 48) / min)));
}

/** True inside a tab screen, where the top navigation bar is already showing. */
export const InTopNav = createContext(false);
export const useInTopNav = () => useContext(InTopNav);

/**
 * Bottom sheets: on phones they slide up from the bottom; in the wide web
 * layout they become a centred card, so they don't stretch across the screen.
 */
export function useSheet(): { backdrop: object; panel: object } {
  const wide = useWide();
  return wide
    ? { backdrop: { justifyContent: 'center', alignItems: 'center', padding: 24 }, panel: { width: '100%', maxWidth: 560, borderRadius: 24, overflow: 'hidden' } }
    : { backdrop: { justifyContent: 'flex-end' }, panel: {} };
}
