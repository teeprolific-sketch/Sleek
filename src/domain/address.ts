import { cityInfo } from '../data/locations';
import { areaPoint, distanceKm } from './geo';
import { moderateMessage } from './moderation';
import type { Address, Job } from './types';

/**
 * Saved addresses and the "pin my door" point.
 *
 * - A pin must sit inside the address's area (5 km from the area centre, 25 km from the city
 *   centre when the area isn't on our map), so a pin dropped in the wrong place is caught.
 * - With a pin, the artisan's check-in must be within 200 m of the door (2 km without one).
 * - Jobs copy the address when booked. A new pin also updates the customer's jobs that aren't
 *   paid yet; once a job is paid its address and pin are locked, so nobody can move the door
 *   away from an artisan who is on the way.
 */
export const MAX_ADDRESSES = 10;
export const PLACEHOLDER_LINE = 'Add your street address';
const PIN_RADIUS_KM = { area: 5, city: 25 };
const NIGERIA = { lat: [4, 14], lng: [2.6, 14.7] };

/** The street hasn't been filled in yet (new accounts start with a placeholder). */
export const isPlaceholderAddress = (a: Pick<Address, 'line1'> | undefined) => !a || !a.line1.trim() || a.line1.trim() === PLACEHOLDER_LINE;

/** Why this address can't be saved, or null. */
export function addressProblem(a: Address, others: Address[] = []): string | null {
  if (a.label.trim().length < 2 || a.label.trim().length > 20) return 'Give the address a short name, like Home or Office.';
  if (others.some((o) => o.label.trim().toLowerCase() === a.label.trim().toLowerCase())) return `You already have an address called “${a.label.trim()}”.`;
  if (isPlaceholderAddress(a) || a.line1.trim().length < 5) return 'Enter the house number and street.';
  if (a.line1.length > 120 || (a.landmark ?? '').length > 80) return 'Keep the address shorter.';
  if (!a.city.trim() || !a.area.trim()) return 'Choose the city and area.';
  // The address is shared with the artisan after payment: no contact details in it.
  if (!moderateMessage([a.label, a.line1, a.landmark ?? ''].join(' ')).allowed) return 'Addresses can’t include phone numbers, emails or links. Sleek shares the address with your artisan for you.';
  return null;
}

/** Why this pin can't be used for this address, or null. */
export function pinProblem(a: Pick<Address, 'area' | 'city'>, p: { lat: number; lng: number }): string | null {
  if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng) || p.lat < NIGERIA.lat[0] || p.lat > NIGERIA.lat[1] || p.lng < NIGERIA.lng[0] || p.lng > NIGERIA.lng[1]) return 'That pin isn’t in Nigeria. Move it to your door.';
  const area = areaPoint(a.area, a.city);
  const city = cityInfo(a.city);
  const centre = area ?? (city ? ([city.lat, city.lng] as [number, number]) : null);
  if (!centre) return null;
  const km = distanceKm(centre, [p.lat, p.lng]);
  const max = area ? PIN_RADIUS_KM.area : PIN_RADIUS_KM.city;
  if (km > max) return `That pin is ${Math.round(km)} km from ${area ? a.area : a.city}. Move it to your door, or change the area.`;
  return null;
}

/** Same saved address (jobs keep a copy of it). */
export const sameAddress = (x: Pick<Address, 'label' | 'line1'>, y: Pick<Address, 'label' | 'line1'>) => x.label === y.label && x.line1 === y.line1;

/** A job whose address (and pin) can still follow the saved address: not paid yet. */
export const addressFollowsSaved = (j: Pick<Job, 'status'>) => j.status === 'requested' || j.status === 'price_agreed';
