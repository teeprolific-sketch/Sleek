/**
 * KYC provider adapter (NIN lookup, liveness, face match, skill-video analysis).
 * Production: implement against a NIMC-licensed provider (Smile ID, Prembly,
 * Youverify, Dojah…). Raw NIN and biometrics stay with the provider; Sleek
 * stores only results, scores and the last 4 NIN digits.
 */
import { idType, type DocPhotoSignals, type IdTypeId } from '../../../src/domain/idDocuments';

export interface IdentityProvider {
  readonly name: string;
  lookupNIN(nin: string, claimedName: string): Promise<{ ok: boolean; fullName?: string; recordPhotoRef?: string; error?: string }>;
  checkLiveness(i: { mediaUris: string[]; challenges: string[] }): Promise<{ passed: boolean; score: number; selfieRef?: string; reason?: string }>;
  faceMatch(i: { selfieRef: string; referenceRef: string }): Promise<{ score: number }>;
  analyseSkillVideo(i: { uri: string; durationSec: number; referenceRef: string }): Promise<{ livenessPassed: boolean; faceMatchScore: number }>;
  /** Any accepted ID (NIN, passport, driver's licence, voter's card...) checked with its issuer. */
  lookupId(i: { idType: IdTypeId; number: string; claimedName: string }): Promise<{ ok: boolean; fullName?: string; recordPhotoRef?: string; error?: string }>;
  /** Screen / photocopy / corners / readability checks on the photo of the physical document. */
  analyseDocPhoto(i: { uri: string; capturedInApp: boolean }): Promise<DocPhotoSignals>;
}

/** Deterministic mock. NIN 00000000000 is "not found"; a liveness frame URI containing "spoof" fails. */
export class MockIdentity implements IdentityProvider {
  async lookupId(i: { idType: IdTypeId; number: string; claimedName: string }) {
    if (i.idType === 'ng_nin') return this.lookupNIN(i.number, i.claimedName);
    if (!idType(i.idType).pattern.test(i.number)) return { ok: false, error: 'That document number is not valid.' };
    return { ok: true, fullName: i.claimedName.trim(), recordPhotoRef: `${i.idType}_${i.number.slice(-4)}` };
  }
  async analyseDocPhoto(i: { uri: string; capturedInApp: boolean }) {
    return { capturedInApp: i.capturedInApp, screenDetected: i.uri.includes('screen'), photocopyDetected: i.uri.includes('photocopy'), cornersVisible: true, readable: true };
  }
  readonly name = 'mock';
  async lookupNIN(nin: string, claimedName: string) {
    if (!/^\d{11}$/.test(nin)) return { ok: false, error: 'A NIN has 11 digits.' };
    if (/^0+$/.test(nin)) return { ok: false, error: 'This NIN was not found on the NIMC database.' };
    return { ok: true, fullName: claimedName.trim(), recordPhotoRef: `nimc_${nin.slice(-4)}` };
  }
  async checkLiveness(i: { mediaUris: string[]; challenges: string[] }) {
    const passed = i.mediaUris.length >= i.challenges.length && !i.mediaUris.some((u) => u.includes('spoof'));
    return passed ? { passed, score: 0.97, selfieRef: `selfie_${Date.now()}` } : { passed, score: 0.2, reason: 'We could not confirm a live person. Try again in good light.' };
  }
  async faceMatch() {
    return { score: 0.93 };
  }
  async analyseSkillVideo(i: { uri: string; durationSec: number }) {
    return { livenessPassed: !i.uri.includes('spoof'), faceMatchScore: i.uri.includes('otherface') ? 0.4 : 0.9 };
  }
}
