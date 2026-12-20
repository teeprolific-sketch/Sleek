/**
 * Identity verification adapter: ID document lookup (NIN, passport, driver's
 * licence, voter's card...), document photo checks, active liveness and face match.
 *
 * Production: the app uploads encrypted captures to the Sleek backend, which
 * calls a NIMC-licensed provider (e.g. Smile ID / Prembly / Youverify / Dojah)
 * server-side. Raw NIN and biometric data never live on the device: we keep
 * only the last 4 digits and pass/fail results. Captures are deleted from the
 * device cache after upload.
 */

export interface NinLookupResult {
  ok: boolean;
  fullName?: string;
  /** Opaque server reference to the NIMC record photo — used for face match. */
  recordPhotoRef?: string;
  error?: string;
}

export interface LivenessResult {
  passed: boolean;
  score: number;
  selfieRef?: string;
  reason?: string;
}

export interface IdentityProvider {
  lookupNIN(nin: string, claimedName: string): Promise<NinLookupResult>;
  /** Any accepted document (NIN, passport, driver's licence, voter's card, Ghana Card, ...) checked with its issuer. */
  lookupId(input: { idType: IdTypeId; number: string; claimedName: string }): Promise<NinLookupResult>;
  /** Screen / photocopy / corner / readability checks on the photo of the physical document. */
  analyseDocPhoto(input: { uri: string; capturedInApp: boolean }): Promise<DocPhotoSignals>;
  checkLiveness(input: { frames: string[]; challenges: string[] }): Promise<LivenessResult>;
  faceMatch(input: { selfieRef: string; referenceRef: string }): Promise<{ score: number }>;
  /** Runs liveness + face match on a recorded skill video. */
  analyseSkillVideo(input: { uri: string; durationSec: number; identityRef: string }): Promise<{ livenessPassed: boolean; faceMatchScore: number }>;
  /** Finds the face in a proof-of-work photo and matches it to the verified identity. */
  analyseSkillPhoto(input: { uri: string; identityRef: string }): Promise<{ faceVisible: boolean; faceMatchScore: number }>;
}

import { idType, type DocPhotoSignals, type IdTypeId } from '../domain/idDocuments';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Deterministic simulated provider for development & demos. NIN 00000000000 always fails. */
export const mockIdentity: IdentityProvider = {
  async lookupNIN(nin, claimedName) {
    await wait(1100);
    if (!/^\d{11}$/.test(nin)) return { ok: false, error: 'A NIN has 11 digits.' };
    if (/^0+$/.test(nin)) return { ok: false, error: 'This NIN was not found on the NIMC database.' };
    return { ok: true, fullName: claimedName.trim() || 'Verified Name', recordPhotoRef: `nimc_${nin.slice(-4)}` };
  },
  async lookupId({ idType: t, number, claimedName }) {
    await wait(1100);
    const type = idType(t);
    if (!type.pattern.test(number)) return { ok: false, error: `That ${type.numberLabel.toLowerCase()} is not valid.` };
    if (/^0+$/.test(number.replace(/\D/g, '')) && number.replace(/\D/g, '').length > 5) return { ok: false, error: `This document was not found by ${type.authority}.` };
    return { ok: true, fullName: claimedName.trim() || 'Verified Name', recordPhotoRef: `${t}_${number.slice(-4)}` };
  },
  async analyseDocPhoto({ uri, capturedInApp }) {
    await wait(700);
    // Demo: a photo labelled "screen" or "copy" fails, so the rule can be tried.
    return { capturedInApp, screenDetected: /screen/i.test(uri), photocopyDetected: /copy|scan/i.test(uri), cornersVisible: true, readable: true };
  },
  async checkLiveness({ frames, challenges }) {
    await wait(1200);
    const passed = frames.length >= challenges.length && frames.length > 0;
    return passed
      ? { passed, score: 0.97, selfieRef: `selfie_${Date.now()}` }
      : { passed, score: 0.2, reason: 'We could not see all the movements. Try again in good light.' };
  },
  async faceMatch({ selfieRef }) {
    await wait(800);
    // Demo: a selfie labelled "notme" is someone else's face, so the mismatch path can be tried.
    return { score: /notme/i.test(selfieRef) ? 0.31 : 0.93 };
  },
  async analyseSkillVideo({ durationSec }) {
    await wait(1500);
    return { livenessPassed: durationSec > 0, faceMatchScore: durationSec > 0 ? 0.9 : 0 };
  },
  async analyseSkillPhoto({ uri }) {
    await wait(400);
    // Demo: a file name containing "noface" simulates a photo without the artisan in it.
    const face = !/noface/i.test(uri);
    return { faceVisible: face, faceMatchScore: face ? 0.91 : 0 };
  },
};

export const identity: IdentityProvider = mockIdentity;

/** Lightweight integrity hash computed at capture time so reused videos can be detected server-side. */
export function captureHash(uri: string, at: string): string {
  let h = 2166136261;
  for (const ch of uri + at) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0).toString(16);
}
