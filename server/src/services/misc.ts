/** Media uploads, notifications, Sleek Services orders and the "me" endpoint. */
import { seedSellers, serviceItem, sellerIdFor } from '../../../src/data/seed';
import * as Esc from '../../../src/domain/escrow';
import type { Artisan, CartLine, Customer, DeliveryTarget, Order } from '../../../src/domain/types';
import type { Session } from '../auth';
import type { Deps } from '../context';
import { moderateMessage } from '../../../src/domain/moderation';
import { badRequest, forbidden, notFound, ruleViolation } from '../errors';
import type { PoolClient } from 'pg';
import { addressFollowsSaved, addressProblem, MAX_ADDRESSES, pinProblem, sameAddress } from '../../../src/domain/address';
import { newId } from '../ids';
import { recordLine } from './money';
import { getJob, getUser, notify, saveJob, saveUser } from '../repo';

const iso = (deps: Deps) => new Date(deps.now()).toISOString();

// ---- media ------------------------------------------------------------------
/** Purposes that can be captured. There is no generic/free upload. */
export const MEDIA_PURPOSES = ['issue_photo', 'site_before', 'proof_of_work', 'dispute_evidence', 'delivery_confirmation', 'liveness_frame', 'skill_video', 'certificate', 'arrival_selfie'] as const;
export type MediaPurpose = (typeof MEDIA_PURPOSES)[number];
const VIDEO_PURPOSES: MediaPurpose[] = ['skill_video'];

export async function createUpload(deps: Deps, s: Session, purpose: MediaPurpose, contentType: string, jobId?: string) {
  if (!MEDIA_PURPOSES.includes(purpose)) throw badRequest('That upload type is not allowed.', 'upload_not_allowed');
  const isVideo = contentType.startsWith('video/');
  if (isVideo !== VIDEO_PURPOSES.includes(purpose) || !/^(image\/(jpeg|png|heic|webp)|video\/(mp4|quicktime))$/.test(contentType)) throw badRequest('Unsupported file type for this upload.', 'upload_not_allowed');
  if (jobId) {
    const job = await getJob(deps, jobId);
    if (job.customerId !== s.userId && job.artisanId !== s.userId) throw forbidden();
  }
  if ((purpose === 'skill_video' || purpose === 'arrival_selfie') && s.role !== 'artisan') throw forbidden();
  if (purpose === 'liveness_frame' && s.role !== 'artisan' && s.role !== 'customer') throw forbidden();
  const id = newId('med');
  const signed = await deps.storage.signUpload({ key: `${s.userId}/${purpose}/${id}`, contentType });
  const data = { id, uri: signed.objectUri, purpose, capturedAt: iso(deps), loggedBy: s.userId, jobId, contentType };
  await deps.db.query('INSERT INTO media (id, user_id, job_id, purpose, data) VALUES ($1, $2, $3, $4, $5)', [id, s.userId, jobId ?? null, purpose, JSON.stringify(data)]);
  return { mediaId: id, uploadUrl: signed.uploadUrl, expiresInSec: signed.expiresInSec };
}

// ---- me -------------------------------------------------------------------------
const PRIVATE_IDENTITY_KEYS = ['ninHash', 'recordPhotoRef', 'selfieRef'];
function scrub<T>(u: T): T {
  const x = JSON.parse(JSON.stringify(u));
  const clean = (i?: Record<string, unknown>) => i && PRIVATE_IDENTITY_KEYS.forEach((k) => delete i[k]);
  clean(x.identity);
  (x.workers ?? []).forEach((w: { identity?: Record<string, unknown> }) => clean(w.identity));
  delete x.payoutRecipient;
  return x;
}

export async function me(deps: Deps, s: Session) {
  return scrub(await getUser(deps, s.userId));
}

type Addr = Customer['addresses'][number];
type Point = { lat: number; lng: number };

/** Unpaid requests at the old address follow the change; paid jobs keep the address the artisan was given. */
async function followSaved(deps: Deps, c: PoolClient, customerId: string, old: Addr, next: Addr) {
  const rows = await c.query<{ id: string }>("SELECT id FROM jobs WHERE customer_id = $1 AND status IN ('requested','price_agreed') FOR UPDATE", [customerId]);
  for (const r of rows.rows) {
    const j = await getJob(deps, r.id, c, true);
    if (!addressFollowsSaved(j) || !sameAddress(j.address, old)) continue;
    j.address = next;
    await saveJob(deps, j, c);
  }
}

/**
 * Add or edit a saved address (matched by label; `was` renames one). Checked like the app: a real
 * street, no contact details, names unique, at most MAX_ADDRESSES, and a pin near the chosen area.
 */
export async function addAddress(deps: Deps, s: Session, input: Addr & { was?: string }) {
  if (s.role !== 'customer') throw forbidden();
  const { was, ...raw } = input;
  const addr: Addr = { ...raw, label: raw.label.trim(), line1: raw.line1.trim(), landmark: raw.landmark?.trim() || undefined };
  return deps.db.tx(async (c) => {
    const u = await getUser<Customer>(deps, s.userId, c, true);
    const key = (was ?? addr.label).toLowerCase();
    const old = u.addresses.find((a) => a.label.toLowerCase() === key);
    if (was && !old) throw notFound('Address not found.');
    const others = u.addresses.filter((a) => a !== old);
    if (!old && u.addresses.length >= MAX_ADDRESSES) throw ruleViolation(`You can save up to ${MAX_ADDRESSES} addresses.`, 'too_many_addresses');
    const err = addressProblem(addr, others);
    if (err) throw ruleViolation(err, /phone|email|link/i.test(err) ? 'message_blocked' : 'bad_address');
    // A changed street or area needs a new pin: the old one would point at the old place.
    const moved = !!old && (old.line1 !== addr.line1 || old.area !== addr.area || old.city !== addr.city);
    const next: Addr = addr.lat == null && old && !moved ? { ...addr, lat: old.lat, lng: old.lng } : addr;
    if (next.lat != null && next.lng != null) {
      const pe = pinProblem(next, { lat: next.lat, lng: next.lng });
      if (pe) throw ruleViolation(pe, 'bad_pin');
    }
    u.addresses = old ? u.addresses.map((a) => (a === old ? next : a)) : [...u.addresses, next];
    await saveUser(deps, u, c);
    if (old) await followSaved(deps, c, u.id, old, next);
    return u.addresses;
  });
}

/** Pin the exact door of a saved address (null removes the pin). */
export async function pinAddress(deps: Deps, s: Session, label: string, point: Point | null) {
  if (s.role !== 'customer') throw forbidden();
  return deps.db.tx(async (c) => {
    const u = await getUser<Customer>(deps, s.userId, c, true);
    const old = u.addresses.find((a) => a.label.toLowerCase() === label.toLowerCase());
    if (!old) throw notFound('Address not found.');
    if (point) {
      const pe = pinProblem(old, point);
      if (pe) throw ruleViolation(pe, 'bad_pin');
    }
    const r6 = (n: number) => Math.round(n * 1e6) / 1e6;
    const next: Addr = { ...old, lat: point ? r6(point.lat) : undefined, lng: point ? r6(point.lng) : undefined };
    u.addresses = u.addresses.map((a) => (a === old ? next : a));
    await saveUser(deps, u, c);
    await followSaved(deps, c, u.id, old, next);
    return u.addresses;
  });
}

export async function removeAddress(deps: Deps, s: Session, label: string) {
  if (s.role !== 'customer') throw forbidden();
  return deps.db.tx(async (c) => {
    const u = await getUser<Customer>(deps, s.userId, c, true);
    const old = u.addresses.find((a) => a.label.toLowerCase() === label.toLowerCase());
    if (!old) throw notFound('Address not found.');
    if (u.addresses.length <= 1) throw ruleViolation('Keep at least one address. Edit this one instead.', 'last_address');
    u.addresses = u.addresses.filter((a) => a !== old);
    await saveUser(deps, u, c);
    return u.addresses;
  });
}

// ---- notifications -------------------------------------------------------------
export async function listNotifications(deps: Deps, s: Session) {
  return (await deps.db.query<{ data: object; read: boolean }>('SELECT data, read FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100', [s.userId])).map((r) => ({ ...r.data, read: r.read }));
}
export async function markRead(deps: Deps, s: Session, id?: string) {
  if (id) await deps.db.query('UPDATE notifications SET read = TRUE WHERE id = $1 AND user_id = $2', [id, s.userId]);
  else await deps.db.query('UPDATE notifications SET read = TRUE WHERE user_id = $1', [s.userId]);
}

// ---- Sleek Services orders --------------------------------------------------------
/** Each seller's own delivery fee (Section 1a: Sleek sets no prices). Demo sellers come from the shared seed. */
export function sellerDeliveryFee(sellerId: string): number {
  return seedSellers().find((x) => x.id === sellerId)?.deliveryFee ?? 0;
}

/** Totals are always computed on the server from the catalogue — never trusted from the client. */
export function priceCart(lines: CartLine[]) {
  if (!lines.length) throw badRequest('Your cart is empty.');
  let subtotal = 0;
  let deposit = 0;
  const sellers = new Set<string>();
  for (const l of lines) {
    const it = serviceItem(l.itemId);
    if (!it) throw badRequest(`Unknown item ${l.itemId}.`);
    sellers.add(it.sellerId ?? sellerIdFor(it.vendor));
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > it.stock) throw badRequest(`Invalid quantity for ${it.name}.`);
    if (it.kind === 'rental') {
      const days = l.rentalDays ?? 1;
      if (!Number.isInteger(days) || days < 1 || days > 30) throw badRequest('Rentals are 1–30 days.');
      subtotal += it.price * l.qty * days;
      deposit += (it.deposit ?? 0) * l.qty;
    } else subtotal += it.price * l.qty;
  }
  const deliveryFee = [...sellers].reduce((t, id) => t + sellerDeliveryFee(id), 0);
  return { subtotal, deposit, deliveryFee, total: subtotal + deposit + deliveryFee };
}

export async function placeOrder(deps: Deps, s: Session, i: { lines: CartLine[]; deliverTo: DeliveryTarget; jobId?: string; address?: string }) {
  const totals = priceCart(i.lines);
  let deliveryAddress = i.address?.trim() ?? '';
  if (i.deliverTo === 'artisan') {
    if (!i.jobId) throw ruleViolation('Delivery to an artisan needs a funded job.');
    const job = await getJob(deps, i.jobId);
    if (job.customerId !== s.userId) throw forbidden();
    if (!Esc.isLocationDisclosed(job) || !['funded', 'in_progress'].includes(job.status)) throw ruleViolation('Delivery to an artisan needs a funded job so we know where they will be.');
    const a = await getUser<Artisan>(deps, job.artisanId);
    deliveryAddress = `${a.businessName ?? a.name} — work location, ${a.area}, ${a.city}`;
  }
  if (!deliveryAddress) throw badRequest('Add a delivery address.');
  const id = newId('ord');
  const at = iso(deps);
  const order: Order = { id, userId: s.userId, lines: i.lines, ...totals, deliverTo: i.deliverTo, deliveryAddress, jobId: i.jobId, status: 'placed', placedAt: at, timeline: [{ at, label: 'Order placed — awaiting payment' }] };
  const reference = newId('ord_pay');
  await deps.db.tx(async (c) => {
    await deps.db.query("INSERT INTO orders (id, user_id, status, data) VALUES ($1, $2, 'placed', $3)", [id, s.userId, JSON.stringify(order)], c);
    await deps.db.query("INSERT INTO payments (reference, kind, target_id, user_id, amount, status) VALUES ($1, 'order', $2, $3, $4, 'pending')", [reference, id, s.userId, totals.total], c);
  });
  const checkout = await deps.payments.initializeCharge({ reference, amount: totals.total, email: `${s.userId}@${deps.cfg.customerEmailDomain}`, callbackUrl: deps.cfg.paystackCallbackUrl, metadata: { orderId: id, kind: 'order' } });
  return { order, reference, authorizationUrl: checkout.authorizationUrl };
}

export async function listOrders(deps: Deps, s: Session) {
  return (await deps.db.query<{ data: Order }>('SELECT data FROM orders WHERE user_id = $1 ORDER BY created_at DESC', [s.userId])).map((r) => r.data);
}

/** Vendor/ops status updates (admin console or vendor integration). */
export async function updateOrderStatus(deps: Deps, s: Session, id: string, status: Order['status']) {
  if (s.role !== 'admin') throw forbidden();
  const steps: Order['status'][] = ['confirmed', 'dispatched', 'delivered', 'returned', 'cancelled'];
  if (!steps.includes(status)) throw badRequest('Invalid status.');
  return deps.db.tx(async (c) => {
    const row = await deps.db.one<{ data: Order }>('SELECT data FROM orders WHERE id = $1 FOR UPDATE', [id], c);
    if (!row) throw notFound('Order not found');
    const labels: Record<string, string> = { confirmed: 'Vendor confirmed your order', dispatched: 'Rider picked up your order', delivered: 'Delivered', returned: 'Rental returned', cancelled: 'Cancelled' };
    const o: Order = { ...row.data, status, timeline: [...row.data.timeline, { at: iso(deps), label: labels[status] }] };
    await deps.db.query('UPDATE orders SET status = $2, data = $3 WHERE id = $1', [id, status, JSON.stringify(o)], c);
    if (status === 'delivered' && row.data.status !== 'delivered') {
      // Sleek's commission on each sale line, per seller. Rental deposits are refundable, so they are not sales.
      const bySeller = new Map<string, { product: number; rental: number }>();
      for (const l of o.lines) {
        const it = serviceItem(l.itemId);
        if (!it) continue;
        const sid = it.sellerId ?? sellerIdFor(it.vendor);
        const r = bySeller.get(sid) ?? { product: 0, rental: 0 };
        if (it.kind === 'rental') r.rental += it.price * l.qty * (l.rentalDays ?? 1);
        else r.product += it.price * l.qty;
        bySeller.set(sid, r);
      }
      for (const [sid, r] of bySeller) {
        await recordLine(deps, c, { sourceType: 'order', sourceId: id, lineType: 'product', grossNaira: r.product, payeeId: sid });
        await recordLine(deps, c, { sourceType: 'order', sourceId: id, lineType: 'rental', grossNaira: r.rental, payeeId: sid });
      }
      await recordLine(deps, c, { sourceType: 'order', sourceId: id, lineType: 'delivery_fee', grossNaira: o.deliveryFee, payeeId: o.rider?.id ?? 'rider_unassigned' });
    }
    await notify(deps, o.userId, `Order ${status}`, `Order #${id.slice(-6).toUpperCase()}: ${labels[status]}.`, `/orders/${id}`, c);
    return o;
  });
}
