/**
 * Identity documents Sleek accepts, per country. Everyone (customers, artisans,
 * workers, sellers, riders and guarantors) can use any document on their
 * country's list. Every document is checked with the issuing authority through
 * Sleek's verification partner, and a photo of the physical card or booklet
 * (a hard copy, not a screen or a scan) is required.
 */

export type IdTypeId =
  | 'ng_nin'
  | 'ng_passport'
  | 'ng_drivers_licence'
  | 'ng_voters_card'
  | 'gh_card'
  | 'gh_passport'
  | 'gh_drivers_licence'
  | 'passport'
  | 'ng_residence_permit';

export interface IdType {
  id: IdTypeId;
  country: string;
  label: string;
  /** Who checks it. */
  authority: string;
  numberLabel: string;
  placeholder: string;
  hint: string;
  pattern: RegExp;
  /** How many characters to keep after the check (never the full number). */
  keepLast: number;
}

export const ID_TYPES: IdType[] = [
  { id: 'ng_nin', country: 'Nigeria', label: 'NIN (National Identity Number slip or card)', authority: 'NIMC', numberLabel: 'NIN (11 digits)', placeholder: '•••••••••••', hint: 'Dial *346# from the phone linked to your NIN to see it.', pattern: /^\d{11}$/, keepLast: 4 },
  { id: 'ng_passport', country: 'Nigeria', label: 'Nigerian international passport', authority: 'Nigeria Immigration Service', numberLabel: 'Passport number', placeholder: 'e.g. A12345678', hint: 'One letter and 8 digits, on the photo page.', pattern: /^[A-Z]\d{8}$/, keepLast: 4 },
  { id: 'ng_drivers_licence', country: 'Nigeria', label: 'Driver’s licence (FRSC)', authority: 'FRSC', numberLabel: 'Licence number', placeholder: 'e.g. ABC12345AA12', hint: '12 letters and numbers on the front of the card.', pattern: /^[A-Z]{3}[A-Z0-9]{9}$/, keepLast: 4 },
  { id: 'ng_voters_card', country: 'Nigeria', label: 'Permanent voter’s card (PVC)', authority: 'INEC', numberLabel: 'VIN (19 characters)', placeholder: 'e.g. 90F5B0407E295679183', hint: 'The Voter Identification Number on the front of the card.', pattern: /^[A-Z0-9]{19}$/, keepLast: 4 },
  { id: 'ng_residence_permit', country: 'Nigeria', label: 'Residence permit (CERPAC), for foreign nationals', authority: 'Nigeria Immigration Service', numberLabel: 'Permit number', placeholder: 'e.g. RP1234567', hint: 'Used together with your passport.', pattern: /^[A-Z0-9]{6,12}$/, keepLast: 4 },
  { id: 'gh_card', country: 'Ghana', label: 'Ghana Card', authority: 'National Identification Authority', numberLabel: 'Ghana Card number', placeholder: 'GHA-123456789-0', hint: 'Starts with GHA.', pattern: /^GHA-?\d{9}-?\d$/, keepLast: 4 },
  { id: 'gh_passport', country: 'Ghana', label: 'Ghana passport', authority: 'Ghana Passport Office', numberLabel: 'Passport number', placeholder: 'e.g. G1234567', hint: 'On the photo page.', pattern: /^[A-Z]\d{7}$/, keepLast: 4 },
  { id: 'gh_drivers_licence', country: 'Ghana', label: 'Driver’s licence (DVLA)', authority: 'DVLA Ghana', numberLabel: 'Licence number', placeholder: 'e.g. ABC-12345678-12345', hint: 'On the front of the card.', pattern: /^[A-Z0-9-]{8,20}$/, keepLast: 4 },
  { id: 'passport', country: 'Other country', label: 'International passport', authority: 'Issuing country (checked by our partner)', numberLabel: 'Passport number', placeholder: 'As printed on the photo page', hint: 'Letters and numbers on the photo page.', pattern: /^[A-Z0-9]{6,12}$/, keepLast: 4 },
];

export const ID_COUNTRIES = [...new Set(ID_TYPES.map((t) => t.country))];

export const idTypesFor = (country: string) => ID_TYPES.filter((t) => t.country === country);

export function idType(id?: string): IdType {
  return ID_TYPES.find((t) => t.id === id) ?? ID_TYPES[0];
}

export const cleanIdNumber = (raw: string) => raw.toUpperCase().replace(/[\s.]/g, '');

export function validateIdNumber(typeId: IdTypeId, raw: string): string | null {
  const t = idType(typeId);
  const n = cleanIdNumber(raw);
  if (!t.pattern.test(n)) return `Check the ${t.numberLabel.replace(/ \(.+\)/, '').toLowerCase()}. ${t.hint}`;
  return null;
}

/** Short label for lists, e.g. “Driver’s licence ••45AB”. */
export function idSummary(typeId?: string, last?: string): string {
  const t = idType(typeId);
  const short = t.label.replace(/ \(.+\)$/, '').replace(/^Nigerian /, '');
  return last ? `${short} ••${last}` : short;
}

// ---------------------------------------------------------------------------
// Photo of the physical document
// ---------------------------------------------------------------------------

/** What the document-photo check looks at. Done by the verification partner. */
export interface DocPhotoSignals {
  /** Taken with the Sleek camera, not picked from the gallery. */
  capturedInApp: boolean;
  /** Moiré / pixel-grid / bezel detection: the photo is of a phone or computer screen. */
  screenDetected: boolean;
  /** A scan or photocopy (flat, no card edges, no hologram). */
  photocopyDetected: boolean;
  /** All four corners of the card or photo page are visible. */
  cornersVisible: boolean;
  /** Name and number can be read. */
  readable: boolean;
}

export function checkDocPhoto(s: DocPhotoSignals): { ok: boolean; problems: string[] } {
  const problems: string[] = [];
  if (!s.capturedInApp) problems.push('Take the photo with the Sleek camera. Gallery uploads are not accepted.');
  if (s.screenDetected) problems.push('This looks like a photo of a screen. Photograph the physical card or passport itself.');
  if (s.photocopyDetected) problems.push('This looks like a photocopy or scan. Photograph the original card or passport.');
  if (!s.cornersVisible) problems.push('Fit the whole card in the frame so all four corners show.');
  if (!s.readable) problems.push('We couldn’t read it. Retake in good light without glare.');
  return { ok: problems.length === 0, problems };
}
