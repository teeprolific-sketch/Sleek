/**
 * Guarantors, two phases (same rules as the app, from src/domain/guarantor.ts):
 *  1. SMS code the guarantor reads back to the professional.
 *  2. A private live link (48 hours): on camera they say their full name, their
 *     occupation and answer one random question, then photograph their own
 *     physical ID. The Sleek team reviews it within 24 hours.
 * No jobs (or going online) until the guarantor is verified.
 */
import { readyForWork } from '../../../src/domain/activation';
import { GUARDIAN_RELATIONSHIP, isMinor } from '../../../src/domain/age';
import { checkGuarantorSubmission, linkExpired, linkExpiresAt, pickQuestion } from '../../../src/domain/guarantor';
import { checkDocPhoto, cleanIdNumber, validateIdNumber, type IdTypeId } from '../../../src/domain/idDocuments';
import type { Artisan, Courier, Guarantor, Seller } from '../../../src/domain/types';
import { namesMatch } from '../../../src/domain/verification';
import { normalisePhone, type Session } from '../auth';
import type { Deps } from '../context';
import { badRequest, forbidden, notFound, ruleViolation } from '../errors';
import { newId, sha256 } from '../ids';
import { adminIds, audit, getUser, notify, saveUser } from '../repo';

type Pro = (Artisan | Seller | Courier) & { guarantorCodeHash?: string; activatedAt?: string };
const iso = (deps: Deps) => new Date(deps.now()).toISOString();
const PRO_ROLES = ['artisan', 'seller', 'rider'];

async function mutatePro<T>(deps: Deps, userId: string, fn: (u: Pro) => T | Promise<T>): Promise<T> {
  return deps.db.tx(async (c) => {
    const u = (await getUser(deps, userId, c, true)) as unknown as Pro;
    if (!PRO_ROLES.includes(u.role)) throw forbidden('Only professional accounts have a guarantor.');
    const out = await fn(u);
    await saveUser(deps, u, c);
    return out;
  });
}

/** Opens the account once identity and the guarantor's SMS step are done (work still waits for the reviews). */
export function maybeActivate(u: Pro, at: string) {
  if (!u.activatedAt && u.identity.faceMatch === 'passed' && u.guarantor?.status === 'confirmed') u.activatedAt = at;
}

export async function setGuarantor(deps: Deps, s: Session, g: { name: string; phone: string; relationship: string; occupation: string }) {
  if (g.name.trim().split(/\s+/).length < 2) throw badRequest('Enter the guarantor’s full name: first name and surname.');
  if (g.relationship.trim().length < 3) throw badRequest('Choose how you know them.');
  if (g.occupation.trim().length < 3) throw badRequest('Enter their occupation (what they do).');
  const phone = normalisePhone(g.phone);
  const code = String(100000 + (Number.parseInt(sha256(`${newId('gc')}:${deps.now()}`).slice(0, 8), 16) % 900000));
  await mutatePro(deps, s.userId, async (u) => {
    if (normalisePhone(u.phone) === phone) throw ruleViolation('Your guarantor can’t use your own phone number.', 'guarantor_invalid');
    if (namesMatch(u.name, g.name)) throw ruleViolation('You can’t be your own guarantor.', 'guarantor_invalid');
    if (isMinor(u, deps.now()) && g.relationship.trim() !== GUARDIAN_RELATIONSHIP) throw ruleViolation('You’re under 18, so your guarantor must be your parent or legal guardian.', 'guardian_required');
    const taken = await deps.db.one<{ id: string }>("SELECT id FROM users WHERE id <> $1 AND data->'guarantor'->>'phone' = $2", [u.id, phone]);
    if (taken) throw ruleViolation('This person already guarantees another Sleek account. Choose someone else.', 'guarantor_in_use');
    u.guarantor = { name: g.name.trim(), phone, relationship: g.relationship.trim(), occupation: g.occupation.trim(), status: 'pending', check: 'not_sent' };
    u.guarantorCodeHash = sha256(`guar:${u.id}:${code}`);
  });
  await deps.sms.send(phone, `Sleek: you were named as a guarantor. If you agree, share this code: ${code}. If you don’t know this person, ignore this message.`);
  return deps.cfg.env === 'production' ? { sent: true } : { sent: true, devCode: code };
}

function issueLink(deps: Deps, u: Pro) {
  const token = newId('gl');
  const sentAt = iso(deps);
  u.guarantor = { ...u.guarantor!, check: 'link_sent', link: { token, sentAt, expiresAt: linkExpiresAt(sentAt) }, question: pickQuestion(token, u.name), submission: undefined, reviewNote: undefined };
  return { token, expiresAt: u.guarantor.link!.expiresAt };
}

export async function confirmGuarantor(deps: Deps, s: Session, code: string) {
  const link = await mutatePro(deps, s.userId, (u) => {
    if (!u.guarantor) throw ruleViolation('Add a guarantor first.', 'guarantor_missing');
    if (u.guarantorCodeHash !== sha256(`guar:${u.id}:${code.trim()}`)) throw ruleViolation('That code is not correct. Ask your guarantor for the code we texted them.', 'guarantor_code');
    u.guarantor = { ...u.guarantor, status: 'confirmed', confirmedAt: iso(deps) };
    delete u.guarantorCodeHash;
    maybeActivate(u, iso(deps));
    return issueLink(deps, u);
  });
  await sendLinkSms(deps, s.userId, link.token);
  return deps.cfg.env === 'production' ? { linkSent: true, expiresAt: link.expiresAt } : { linkSent: true, expiresAt: link.expiresAt, devToken: link.token };
}

export async function resendLink(deps: Deps, s: Session) {
  const link = await mutatePro(deps, s.userId, (u) => {
    const g = u.guarantor;
    if (!g || g.status !== 'confirmed') throw ruleViolation('Your guarantor must confirm the SMS code first.', 'guarantor_code');
    if (g.check === 'verified' || g.check === 'submitted') throw ruleViolation('Your guarantor has already completed the live check.', 'guarantor_done');
    return issueLink(deps, u);
  });
  await sendLinkSms(deps, s.userId, link.token);
  return deps.cfg.env === 'production' ? { linkSent: true, expiresAt: link.expiresAt } : { linkSent: true, expiresAt: link.expiresAt, devToken: link.token };
}

async function sendLinkSms(deps: Deps, userId: string, token: string) {
  const u = (await getUser(deps, userId)) as unknown as Pro;
  await deps.sms.send(u.guarantor!.phone, `Sleek: please complete your guarantor check for ${u.name.split(' ')[0]} within 48 hours: https://sleek.app/g/${token}`);
}

async function ownerByToken(deps: Deps, token: string): Promise<Pro> {
  const row = await deps.db.one<{ id: string }>("SELECT id FROM users WHERE data->'guarantor'->'link'->>'token' = $1", [token]);
  if (!row) throw notFound('This link is not valid.');
  return (await getUser(deps, row.id)) as unknown as Pro;
}

/** Public (no sign-in): what the guarantor sees when they open the link. */
export async function linkInfo(deps: Deps, token: string) {
  const u = await ownerByToken(deps, token);
  const g = u.guarantor!;
  return { personName: u.name, guarantorName: g.name, question: g.question, expiresAt: g.link!.expiresAt, expired: linkExpired(g, deps.now()), status: g.check };
}

/** Public: the guarantor uploads their video and ID photo through the link (stored under the owner's account). */
export async function linkUpload(deps: Deps, token: string, purpose: 'guarantor_video' | 'id_document', contentType: string) {
  const u = await ownerByToken(deps, token);
  if (linkExpired(u.guarantor!, deps.now())) throw ruleViolation('This link expired.', 'link_expired');
  const isVideo = purpose === 'guarantor_video';
  if (isVideo ? !/^video\/(mp4|quicktime)$/.test(contentType) : !/^image\/(jpeg|png|heic|webp)$/.test(contentType)) throw badRequest('Unsupported file type for this upload.', 'upload_not_allowed');
  const id = newId('med');
  const signed = await deps.storage.signUpload({ key: `${u.id}/${purpose}/${id}`, contentType });
  const data = { id, uri: signed.objectUri, purpose, capturedAt: iso(deps), loggedBy: `guarantor:${token}`, contentType };
  await deps.db.query('INSERT INTO media (id, user_id, job_id, purpose, data) VALUES ($1, $2, NULL, $3, $4)', [id, u.id, purpose, JSON.stringify(data)]);
  return { mediaId: id, uploadUrl: signed.uploadUrl, expiresInSec: signed.expiresInSec };
}

export async function submitLink(deps: Deps, token: string, i: { statedName: string; statedOccupation: string; statedAddress: string; answer: string; videoMediaId: string; videoSec: number; idType: IdTypeId; idNumber: string; idPhotoMediaId: string }) {
  const u0 = await ownerByToken(deps, token);
  const bad = validateIdNumber(i.idType, i.idNumber);
  if (bad) throw badRequest(bad);
  const media = await deps.db.query<{ id: string; purpose: string; data: { uri: string; claimed?: boolean } }>('SELECT id, purpose, data FROM media WHERE id = ANY($1) AND user_id = $2', [[i.videoMediaId, i.idPhotoMediaId], u0.id]);
  const video = media.find((m) => m.id === i.videoMediaId && m.purpose === 'guarantor_video');
  const photo = media.find((m) => m.id === i.idPhotoMediaId && m.purpose === 'id_document');
  if (!video || !photo) throw badRequest('Record the video and take the ID photo through this link.');
  if (video.data.claimed || photo.data.claimed) throw ruleViolation('These files were already used.', 'media_reused');
  const clean = cleanIdNumber(i.idNumber);
  const doc = checkDocPhoto(await deps.identity.analyseDocPhoto({ uri: photo.data.uri, capturedInApp: true }));
  if (!doc.ok) throw ruleViolation(doc.problems.join(' '), 'id_photo_rejected');
  const lookup = await deps.identity.lookupId({ idType: i.idType, number: clean, claimedName: i.statedName });
  if (!lookup.ok) throw ruleViolation(lookup.error ?? 'We could not verify that ID.', 'id_failed');
  const analysis = await deps.identity.analyseSkillVideo({ uri: video.data.uri, durationSec: i.videoSec, referenceRef: lookup.recordPhotoRef ?? '' });
  await deps.db.query('UPDATE media SET data = data || \'{"claimed":true}\' WHERE id = ANY($1)', [[video.id, photo.id]]);
  await mutatePro(deps, u0.id, (u) => {
    const g = u.guarantor as Guarantor;
    const sub = { statedName: i.statedName.trim(), statedOccupation: i.statedOccupation.trim(), statedAddress: i.statedAddress.trim(), question: g.question ?? '', answer: i.answer.trim(), videoSec: i.videoSec, videoUri: video.data.uri, livenessPassed: analysis.livenessPassed, faceMatchScore: analysis.faceMatchScore, idType: i.idType, idLast4: clean.slice(-4), idPhotoUri: photo.data.uri, idPhotoOk: true };
    const problems = checkGuarantorSubmission(g, sub, deps.now(), isMinor(u, deps.now()));
    if (namesMatch(u.name, i.statedName)) problems.push('A person can’t be their own guarantor.');
    if (problems.length) throw ruleViolation(problems.join(' '), 'guarantor_check_failed');
    u.guarantor = { ...g, check: 'submitted', submission: { ...sub, submittedAt: iso(deps) } };
  });
  await notify(deps, u0.id, 'Your guarantor sent their live check', 'The Sleek team reviews it within 24 hours.', '/verify');
  for (const adm of await adminIds(deps)) await notify(deps, adm, 'Guarantor check to review (due in 24h)', `${u0.guarantor!.name} for ${u0.name}`, '/admin/verifications');
  return { status: 'submitted' };
}

export async function guarantorQueue(deps: Deps, s: Session) {
  if (s.role !== 'admin') throw forbidden();
  const rows = await deps.db.query<{ data: Pro }>("SELECT data FROM users WHERE data->'guarantor'->>'check' = 'submitted'");
  const out = await Promise.all(
    rows.map(async ({ data: u }) => {
      const sub = u.guarantor?.submission;
      const sign = async (uri?: string) => (uri ? (await deps.storage.signDownload({ objectUri: uri })).url : undefined);
      return { userId: u.id, name: u.name, role: u.role, videoUrl: await sign(sub?.videoUri), idPhotoUrl: await sign(sub?.idPhotoUri), guarantor: { ...u.guarantor, link: undefined, submission: sub && { ...sub, videoUri: undefined, idPhotoUri: undefined } } };
    }),
  );
  return out.sort((a, b) => (a.guarantor.submission?.submittedAt ?? '').localeCompare(b.guarantor.submission?.submittedAt ?? ''));
}

export async function reviewGuarantor(deps: Deps, s: Session, i: { userId: string; decision: 'verified' | 'rejected'; note: string }) {
  if (s.role !== 'admin') throw forbidden();
  if (i.decision === 'rejected' && i.note.trim().length < 5) throw badRequest('Give a reason. The person is told it.');
  const ready = await mutatePro(deps, i.userId, (u) => {
    if (u.guarantor?.check !== 'submitted') throw notFound('No guarantor check waiting for review.');
    u.guarantor = { ...u.guarantor, check: i.decision, reviewedAt: iso(deps), reviewedBy: s.userId, reviewNote: i.note.trim() || undefined };
    maybeActivate(u, iso(deps));
    return readyForWork(u);
  });
  await audit(deps, s.userId, `guarantor.${i.decision}`, i.userId, { note: i.note });
  await notify(deps, i.userId, i.decision === 'verified' ? 'Guarantor verified' : 'Guarantor check not accepted', i.decision === 'verified' ? (ready ? 'You can now receive work on Sleek.' : 'Next: get a skill approved by the Sleek team.') : `Reason: ${i.note}. Send a new link or choose another guarantor.`, '/verify');
  return { ok: true, readyForWork: ready };
}
