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
  // Everyday Lagos and Abuja needs
  { categoryId: 'solar_installer', title: 'Solar & inverter', photo: 'cat.solar_installer', icon: 'sunny-outline', tint: 'gold' },
  { categoryId: 'fumigation', title: 'Fumigation', photo: 'cat.fumigation', icon: 'bug-outline', tint: 'green' },
  { categoryId: 'laundry', title: 'Laundry & ironing', photo: 'cat.laundry', icon: 'shirt-outline', tint: 'sky' },
  { categoryId: 'borehole', title: 'Borehole & pump', photo: 'cat.borehole', icon: 'water-outline', tint: 'teal' },
  { categoryId: 'dstv_installer', title: 'Decoder install', photo: 'cat.dstv_installer', icon: 'tv-outline', tint: 'deep' },
  { categoryId: 'cctv', title: 'CCTV & security', photo: 'cat.cctv', icon: 'videocam-outline', tint: 'deep' },
  { categoryId: 'pop_ceiling', title: 'POP ceiling', photo: 'cat.pop_ceiling', icon: 'layers-outline', tint: 'violet' },
  { categoryId: 'tiler', title: 'Tiler', photo: 'cat.tiler', icon: 'grid-outline', tint: 'gold' },
  { categoryId: 'fridge_tech', title: 'Fridge & freezer', photo: 'cat.fridge_tech', icon: 'snow-outline', tint: 'sky' },
  { categoryId: 'barber', title: 'Barber', photo: 'cat.barber', icon: 'cut-outline', tint: 'coral' },
  { categoryId: 'car_wash', title: 'Car wash at home', photo: 'cat.car_wash', icon: 'car-sport-outline', tint: 'deep' },
  { categoryId: 'nails', title: 'Nails', photo: 'cat.nails', icon: 'hand-left-outline', tint: 'rose' },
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
  { id: 'owambe', title: 'Oblee this weekend?', photo: 'moment.oblee', icon: 'sparkles-outline', tint: 'rose', packageId: 'owambe' },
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
  { id: 'm_owambe', kind: 'photo', title: 'Oblee this weekend?', subtitle: 'Glam, gele, DJ and small chops', photo: 'moment.oblee', icon: 'sparkles-outline', tint: 'rose', badge: 'PACKAGE', to: '/package/owambe' },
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
  // Lagos and Abuja essentials: the things nobody can do without
  {
    id: 'water_sorted',
    title: 'Water sorted',
    tagline: 'Borehole, pump, tank and clean water',
    photo: 'cat.borehole',
    icon: 'water-outline',
    tint: 'teal',
    items: [
      { categoryId: 'borehole', label: 'Borehole and pumping machine service' },
      { categoryId: 'water_tank', label: 'Overhead tank wash' },
      { categoryId: 'water_treatment', label: 'Water treatment check' },
      { categoryId: 'plumber', label: 'Leaks and taps fixed' },
    ],
    services: [{ itemId: 'p_pipe' }],
    fromPrice: 95000,
    duration: '1 day',
  },
  {
    id: 'solar_switch',
    title: 'Go solar',
    tagline: 'Panels, inverter and batteries. Less fuel, less noise',
    photo: 'cat.solar_installer',
    icon: 'sunny-outline',
    tint: 'gold',
    items: [
      { categoryId: 'solar_installer', label: 'Solar panels and inverter installed' },
      { categoryId: 'inverter_battery', label: 'Battery setup and check' },
      { categoryId: 'electrician', label: 'Change-over and wiring' },
      { categoryId: 'solar_cleaning', label: 'First panel clean' },
    ],
    services: [{ itemId: 'p_cable' }, { itemId: 'r_ladder' }],
    fromPrice: 650000,
    duration: '1–2 days',
  },
  {
    id: 'pest_free',
    title: 'Pest-free home',
    tagline: 'Rats, cockroaches and mosquitoes gone',
    photo: 'cat.fumigation',
    icon: 'bug-outline',
    tint: 'green',
    items: [
      { categoryId: 'fumigation', label: 'Full fumigation' },
      { categoryId: 'blocked_drain', label: 'Drains and sinks cleared' },
      { categoryId: 'kitchen_deep_clean', label: 'Kitchen deep clean' },
      { categoryId: 'gardener', label: 'Bush and compound clearing' },
    ],
    fromPrice: 70000,
    duration: '1 day',
  },
  {
    id: 'secure_home',
    title: 'Secure your home',
    tagline: 'CCTV, burglary proof and smart locks',
    photo: 'cat.cctv',
    icon: 'shield-checkmark-outline',
    tint: 'deep',
    items: [
      { categoryId: 'cctv', label: 'CCTV cameras installed (4)' },
      { categoryId: 'burglary_proof', label: 'Burglary proof for doors and windows' },
      { categoryId: 'smart_lock', label: 'Smart door lock' },
      { categoryId: 'electrician', label: 'Security lights' },
    ],
    services: [{ itemId: 'r_ladder' }],
    fromPrice: 380000,
    duration: '1–2 days',
  },
  {
    id: 'rainy_season',
    title: 'Rainy season ready',
    tagline: 'No leaks, no flooding, no blocked gutters',
    photo: 'cat.roofer',
    icon: 'rainy-outline',
    tint: 'sky',
    items: [
      { categoryId: 'roofer', label: 'Roof leak check and repair' },
      { categoryId: 'waterproofing', label: 'Waterproofing for walls and slab' },
      { categoryId: 'blocked_drain', label: 'Drains and gutters cleared' },
      { categoryId: 'interlock', label: 'Low spots and paving fixed' },
    ],
    services: [{ itemId: 'r_scaffold' }, { itemId: 'r_ladder' }],
    fromPrice: 180000,
    duration: '2 days',
  },
  {
    id: 'weekly_home',
    title: 'Weekly home care',
    tagline: 'Cleaning, laundry and compound, every week',
    photo: 'cat.housekeeper',
    icon: 'home-outline',
    tint: 'teal',
    items: [
      { categoryId: 'housekeeper', label: 'Housekeeping (2 visits a week)' },
      { categoryId: 'laundry', label: 'Laundry and ironing' },
      { categoryId: 'gardener', label: 'Compound and garden' },
    ],
    services: [{ itemId: 'p_cleaning_kit' }],
    fromPrice: 85000,
    duration: 'Every week',
  },
  {
    id: 'kitchen_fix',
    title: 'Kitchen & appliances fixed',
    tagline: 'Gas, cooker, fridge and washing machine',
    photo: 'cat.cooker_repair',
    icon: 'restaurant-outline',
    tint: 'coral',
    items: [
      { categoryId: 'gas_installer', label: 'Gas pipe and cylinder safety check' },
      { categoryId: 'cooker_repair', label: 'Cooker and oven repair' },
      { categoryId: 'fridge_tech', label: 'Fridge and freezer repair' },
      { categoryId: 'washing_machine', label: 'Washing machine repair' },
    ],
    fromPrice: 60000,
    duration: 'Half a day',
  },
  {
    id: 'school_ready',
    title: 'Back to school',
    tagline: 'Lessons, uniforms, hair and the school run',
    photo: 'cat.tutor',
    icon: 'school-outline',
    tint: 'violet',
    items: [
      { categoryId: 'tutor', label: 'Home lessons (3 a week)' },
      { categoryId: 'tailor', label: 'Uniforms sewn and adjusted' },
      { categoryId: 'braider', label: 'Hair braided for school' },
      { categoryId: 'driver', label: 'School run driver' },
    ],
    fromPrice: 120000,
    duration: '1 month',
  },
  {
    id: 'new_baby',
    title: 'New baby at home',
    tagline: 'A nanny, a spotless home and the first photos',
    photo: 'cat.nanny',
    icon: 'heart-outline',
    tint: 'rose',
    items: [
      { categoryId: 'nanny', label: 'Nanny (day help)' },
      { categoryId: 'deep_cleaning', label: 'Deep clean before baby comes' },
      { categoryId: 'fumigation', label: 'Safe fumigation (2 weeks before)' },
      { categoryId: 'laundry', label: 'Laundry and ironing' },
      { categoryId: 'photographer', label: 'Newborn photos at home' },
    ],
    fromPrice: 210000,
    duration: '1 month',
  },
  {
    id: 'shortlet_ready',
    title: 'Shortlet ready',
    tagline: 'Turnover between guests, done right',
    photo: 'cat.deep_cleaning',
    icon: 'key-outline',
    tint: 'gold',
    items: [
      { categoryId: 'deep_cleaning', label: 'Turnover deep clean' },
      { categoryId: 'laundry', label: 'Sheets and towels washed and ironed' },
      { categoryId: 'handyman', label: 'Small fixes and bulbs' },
      { categoryId: 'dstv_installer', label: 'TV, decoder and Wi-Fi checked' },
      { categoryId: 'fumigation', label: 'Pest control (monthly)' },
    ],
    services: [{ itemId: 'p_cleaning_kit' }],
    fromPrice: 55000,
    duration: 'Half a day',
  },
];

export function servicePackage(id: string) {
  return PACKAGES.find((p) => p.id === id);
}

/** Onboarding slides (photo + one line). */
export const ONBOARDING = [
  { photo: 'onb.skill', focus: '38% 30%', title: 'Real people. Real skill.', body: 'Every artisan, team and agency is face checked, then ID and skill verified.', tint: 'sky' as TintName, icon: 'shield-checkmark-outline' },
  { photo: 'onb.protect', title: 'Your money is protected', body: 'Pay into Sleek Protect Pay. It’s released only when you approve the work.', tint: 'deep' as TintName, icon: 'lock-closed-outline' },
  { photo: 'onb.track', title: 'Track them to your door', body: 'Live map from “on my way” to “I’m here”.', tint: 'teal' as TintName, icon: 'navigate-outline' },
  { photo: 'onb.services', title: 'Buy, sell or rent anything', body: 'Tools and materials on Sleek Services, delivered.', tint: 'gold' as TintName, icon: 'bag-handle-outline' },
];
