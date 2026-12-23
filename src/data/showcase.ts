import type { TintName } from '../theme';

/** A service shown as a photo tile on the home screen and in Explore. */
export interface ServiceTile {
  categoryId: string;
  title: string;
  photo: string;
  icon: string;
  tint: TintName;
}

/** Popular services, shown as photos (tap = everyone who offers it). */
export const POPULAR_SERVICES: ServiceTile[] = [
  { categoryId: 'movers', title: 'Movers', photo: 'svc.movers', icon: 'cube-outline', tint: 'gold' },
  { categoryId: 'electrician', title: 'Electrical check', photo: 'svc.electrician', icon: 'flash-outline', tint: 'sky' },
  { categoryId: 'generator_tech', title: 'Generator repair', photo: 'svc.generator', icon: 'cog-outline', tint: 'coral' },
  { categoryId: 'carpenter', title: 'Carpenter', photo: 'svc.carpenter', icon: 'hammer-outline', tint: 'gold' },
  { categoryId: 'mechanic', title: 'Auto mechanic', photo: 'svc.mechanic', icon: 'car-outline', tint: 'deep' },
  { categoryId: 'cleaner', title: 'House cleaning', photo: 'svc.cleaning', icon: 'sparkles-outline', tint: 'teal' },
  { categoryId: 'tailor', title: 'Tailor', photo: 'svc.tailor', icon: 'cut-outline', tint: 'violet' },
  { categoryId: 'plumber', title: 'Plumber', photo: 'svc.plumber', icon: 'water-outline', tint: 'sky' },
  { categoryId: 'ac_tech', title: 'AC service', photo: 'cat.ac_tech', icon: 'snow-outline', tint: 'teal' },
  { categoryId: 'hair_stylist', title: 'Hair stylist', photo: 'svc.hair', icon: 'color-wand-outline', tint: 'rose' },
  { categoryId: 'painter', title: 'Painter', photo: 'svc.painter', icon: 'color-palette-outline', tint: 'green' },
  { categoryId: 'makeup', title: 'Makeup artist', photo: 'svc.makeup', icon: 'brush-outline', tint: 'rose' },
];

/** Photo + tint for any category (used on cards and the service page). */
export function serviceTile(categoryId: string): ServiceTile | undefined {
  return POPULAR_SERVICES.find((s) => s.categoryId === categoryId);
}

/** "Moments" on the home screen: a picture of a need, one tap to the right service or package. */
export interface Moment {
  id: string;
  title: string;
  photo: string;
  icon: string;
  tint: TintName;
  /** Opens a package, or a service. */
  packageId?: string;
  categoryId?: string;
}

export const MOMENTS: Moment[] = [
  { id: 'moved', title: 'Just moved in?', photo: 'moment.moved', icon: 'home-outline', tint: 'gold', packageId: 'moving_in' },
  { id: 'carpenter', title: 'You need a carpenter', photo: 'svc.carpenter', icon: 'hammer-outline', tint: 'gold', categoryId: 'carpenter' },
  { id: 'nepa', title: 'Light gone again?', photo: 'svc.generator', icon: 'flash-outline', tint: 'coral', categoryId: 'generator_tech' },
  { id: 'owambe', title: 'Owambe this weekend?', photo: 'moment.owambe', icon: 'sparkles-outline', tint: 'rose', packageId: 'owambe' },
  { id: 'car', title: 'Car acting up?', photo: 'svc.mechanic', icon: 'car-outline', tint: 'deep', categoryId: 'mechanic' },
];

/**
 * Home slideshow: artisans' skill videos (them at work, face visible) mixed with
 * "moments". A slide with `video` plays the clip; without one, its photo moves
 * slowly. Demo slides use photos until real artisan videos are uploaded.
 */
export interface Slide {
  id: string;
  kind: 'video' | 'photo';
  title: string;
  subtitle: string;
  photo: string;
  video?: string;
  icon: string;
  tint: TintName;
  badge?: string;
  to: string;
}

export const HERO_SLIDES: Slide[] = [
  { id: 'v_emeka', kind: 'video', title: 'Emeka at work', subtitle: 'Electrician · Gwarinpa, Abuja · 4.7★', photo: 'proof.example1', icon: 'flash-outline', tint: 'sky', to: '/artisan/art_emeka' },
  { id: 'm_moved', kind: 'photo', title: 'Just moved in?', subtitle: 'Movers, cleaning and checks in one tap', photo: 'moment.moved', icon: 'home-outline', tint: 'gold', badge: 'PACKAGE', to: '/package/moving_in' },
  { id: 'v_grace', kind: 'video', title: 'Grace’s deep clean', subtitle: 'Cleaner · Port Harcourt · 4.7★', photo: 'svc.cleaning', icon: 'sparkles-outline', tint: 'teal', to: '/artisan/art_grace' },
  { id: 'm_event', kind: 'photo', title: 'Planning an event?', subtitle: 'Stage, sound, décor and logistics in one booking', photo: 'moment.event_setup', icon: 'easel-outline', tint: 'deep', badge: 'PACKAGE', to: '/package/event_setup' },
  { id: 'm_food', kind: 'photo', title: 'Cooking for a crowd?', subtitle: 'Chef, culinary team and all the kitchen kit', photo: 'moment.event_food', icon: 'restaurant-outline', tint: 'gold', badge: 'PACKAGE', to: '/package/event_food' },
  { id: 'm_owambe', kind: 'photo', title: 'Owambe this weekend?', subtitle: 'Glam, gele, DJ and small chops', photo: 'moment.owambe', icon: 'sparkles-outline', tint: 'rose', badge: 'PACKAGE', to: '/package/owambe' },
  { id: 'v_swift', kind: 'video', title: 'SwiftMove Crew on a move', subtitle: 'Team of 5 · Ikeja, Lagos · 4.8★', photo: 'svc.movers', icon: 'cube-outline', tint: 'gold', to: '/artisan/art_swiftmove' },
];

/** One package = several services that go together, booked in one tap. */
export interface ServicePackage {
  id: string;
  title: string;
  tagline: string;
  photo: string;
  icon: string;
  tint: TintName;
  /** What's included. The first line's trade picks the team or agency that leads the job. */
  items: { categoryId: string; label: string }[];
  /** Things to rent or buy for it on Sleek Services, added to the cart in one tap. */
  services?: { itemId: string; qty?: number }[];
  /** Guide price for the bundle (final price agreed in chat, paid into Sleek Protect Pay). */
  fromPrice: number;
  duration: string;
}

export const PACKAGES: ServicePackage[] = [
  {
    id: 'event_setup',
    title: 'Event setup & management',
    tagline: 'Stage, sound, lights, décor and logistics, handled',
    photo: 'moment.event_setup',
    icon: 'easel-outline',
    tint: 'deep',
    items: [
      { categoryId: 'event_planner', label: 'Planning and on-the-day management' },
      { categoryId: 'stage_lighting', label: 'Stage build and event lighting' },
      { categoryId: 'sound_engineer', label: 'Sound engineer and PA' },
      { categoryId: 'decorator', label: 'Hall décor and table setting' },
      { categoryId: 'event_rentals', label: 'Chairs, tables and canopies set up' },
      { categoryId: 'movers', label: 'Movers: load-in and load-out' },
      { categoryId: 'ushers', label: 'Ushers and event staff' },
      { categoryId: 'cleaner', label: 'Clean-up after the event' },
    ],
    services: [{ itemId: 'r_stage' }, { itemId: 'r_speakers' }, { itemId: 'r_chairs', qty: 2 }, { itemId: 'r_tables', qty: 2 }, { itemId: 'r_canopy' }, { itemId: 'r_generator' }, { itemId: 'r_led' }],
    fromPrice: 450000,
    duration: '1 event',
  },
  {
    id: 'moving_in',
    title: 'Moving in',
    tagline: 'Moved, cleaned and set up in a day',
    photo: 'moment.moved',
    icon: 'home-outline',
    tint: 'gold',
    items: [
      { categoryId: 'movers', label: 'Movers + van' },
      { categoryId: 'deep_cleaning', label: 'Deep clean before you unpack' },
      { categoryId: 'electrician', label: 'Electrical safety check' },
      { categoryId: 'plumber', label: 'Plumbing check' },
      { categoryId: 'tv_mounting', label: 'TV and curtain fitting' },
    ],
    fromPrice: 145000,
    duration: '1 day',
  },
  {
    id: 'owambe',
    title: 'Owambe ready',
    tagline: 'Glam, gele, DJ and small chops',
    photo: 'moment.owambe',
    icon: 'sparkles-outline',
    tint: 'rose',
    items: [
      { categoryId: 'makeup', label: 'Makeup' },
      { categoryId: 'gele', label: 'Gele tying' },
      { categoryId: 'dj', label: 'DJ (4 hours)' },
      { categoryId: 'caterer', label: 'Small chops for 50' },
      { categoryId: 'decorator', label: 'Simple décor' },
    ],
    services: [{ itemId: 'r_chairs' }, { itemId: 'r_canopy' }, { itemId: 'r_speakers' }, { itemId: 'r_chafing' }],
    fromPrice: 260000,
    duration: '1 event',
  },
  {
    id: 'event_food',
    title: 'Food for your event',
    tagline: 'Chef, culinary team, jollof and small chops, served hot',
    photo: 'moment.event_food',
    icon: 'restaurant-outline',
    tint: 'gold',
    items: [
      { categoryId: 'chef', label: 'Head chef for the day' },
      { categoryId: 'culinary', label: 'Menu planning, cooking and plating' },
      { categoryId: 'party_jollof', label: 'Party jollof and fried rice (big pots)' },
      { categoryId: 'caterer', label: 'Small chops and buffet for 100' },
      { categoryId: 'waiters', label: 'Waiters to serve your guests' },
      { categoryId: 'bartender', label: 'Drinks and bar' },
    ],
    services: [{ itemId: 'r_burners' }, { itemId: 'r_pots' }, { itemId: 'r_chafing', qty: 2 }, { itemId: 'r_tables', qty: 2 }, { itemId: 'r_coolers' }, { itemId: 'p_food_packs' }],
    fromPrice: 380000,
    duration: '1 event',
  },
  {
    id: 'home_refresh',
    title: 'Home refresh',
    tagline: 'Paint, fix and fumigate',
    photo: 'svc.painter',
    icon: 'color-palette-outline',
    tint: 'green',
    items: [
      { categoryId: 'painter', label: 'Painting (2 rooms)' },
      { categoryId: 'fumigation', label: 'Fumigation' },
      { categoryId: 'handyman', label: 'Small fixes list' },
      { categoryId: 'cleaner', label: 'After-work clean' },
    ],
    fromPrice: 120000,
    duration: '2 days',
  },
  {
    id: 'car_care',
    title: 'Car care',
    tagline: 'Service, AC and detailing',
    photo: 'svc.mechanic',
    icon: 'car-outline',
    tint: 'deep',
    items: [
      { categoryId: 'mechanic', label: 'Full service' },
      { categoryId: 'auto_ac', label: 'AC gas and check' },
      { categoryId: 'car_detailing', label: 'Interior detailing' },
    ],
    fromPrice: 65000,
    duration: 'Half a day',
  },
  {
    id: 'power_up',
    title: 'Power up',
    tagline: 'Generator, inverter and wiring sorted',
    photo: 'svc.generator',
    icon: 'flash-outline',
    tint: 'coral',
    items: [
      { categoryId: 'generator_tech', label: 'Generator service' },
      { categoryId: 'solar_installer', label: 'Inverter / solar check' },
      { categoryId: 'electrician', label: 'Change-over and wiring check' },
    ],
    fromPrice: 55000,
    duration: 'Half a day',
  },
];

export function servicePackage(id: string) {
  return PACKAGES.find((p) => p.id === id);
}

/** Onboarding slides (photo + one line). */
export const ONBOARDING = [
  { photo: 'onb.artisan', title: 'Real people. Real skill.', body: 'Every artisan, team and agency is ID and face verified.', tint: 'sky' as TintName, icon: 'shield-checkmark-outline' },
  { photo: 'onb.protect', title: 'Your money is protected', body: 'Pay into Sleek Protect Pay. It’s released only when you approve the work.', tint: 'deep' as TintName, icon: 'lock-closed-outline' },
  { photo: 'onb.track', title: 'Track them to your door', body: 'Live map from “on my way” to “I’m here”.', tint: 'teal' as TintName, icon: 'navigate-outline' },
  { photo: 'onb.services', title: 'Buy, sell or rent anything', body: 'Tools and materials on Sleek Services, delivered.', tint: 'gold' as TintName, icon: 'bag-handle-outline' },
];
