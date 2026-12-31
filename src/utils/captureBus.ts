import { router } from 'expo-router';
import type { UploadPurpose } from '../domain/types';

/**
 * Controlled, system-guided uploads. A photo can only be taken live with the
 * camera for a specific purpose, and every capture is logged. The only picker
 * is for a proof-of-work video (verify/skill), which the Sleek team watches.
 */

type Handler = (uri: string) => void;
const handlers = new Map<string, Handler>();

export const PURPOSE_PROMPT: Record<UploadPurpose, { title: string; hint: string }> = {
  issue_photo: { title: 'Upload photo of the issue', hint: 'Show the problem clearly so the artisan can quote accurately.' },
  site_before: { title: 'Photo before starting', hint: 'Capture the condition of the work area before you begin.' },
  proof_of_work: { title: 'Proof of work', hint: 'Show the finished job clearly. Take several angles.' },
  dispute_evidence: { title: 'Dispute evidence', hint: 'Show exactly what is wrong. This goes to the Sleek Trust team.' },
  delivery_confirmation: { title: 'Delivery confirmation', hint: 'Photo of the delivered items.' },
  certificate: { title: 'Trade certificate or licence', hint: 'Lay it flat in good light. All text must be readable.' },
  portfolio: { title: 'Photo of your work', hint: 'Show the finished job clearly. No phone numbers, signs or contact details in the shot.' },
  profile_photo: { title: 'Your profile photo', hint: 'Face the camera in good light. This is what customers see first.' },
  cover_photo: { title: 'Your cover picture', hint: 'Your workshop, your tools or a job you’re proud of. No contact details in the shot.' },
  skill_proof: { title: 'You at work', hint: 'Your face and the work in the same shot. Ask someone to take it.' },
  arrival_selfie: { title: 'Selfie at the door', hint: 'Face the camera in good light, no cap or glasses. Sleek matches it to your verified ID.' },
  id_document: { title: 'Photo of your physical ID', hint: 'The real card or passport, not a screen, scan or photocopy. Fit all four corners in the frame.' },
};

export function requestCapture(purpose: UploadPurpose, onDone: Handler, jobId?: string) {
  const key = `${purpose}_${Date.now()}`;
  handlers.set(key, onDone);
  router.push({ pathname: '/capture', params: { key, purpose, jobId: jobId ?? '' } });
}

export function resolveCapture(key: string, uri: string) {
  const h = handlers.get(key);
  handlers.delete(key);
  h?.(uri);
}

type VideoHandler = (uri: string, durationSec: number) => void;
const videoHandlers = new Map<string, VideoHandler>();

/** Live in-app video, e.g. a work video for the shop page, or `proof` of work (face must show). */
export function requestVideoCapture(onDone: VideoHandler, maxSec = 90, proof = false) {
  const key = `video_${Date.now()}`;
  videoHandlers.set(key, onDone);
  router.push({ pathname: '/capture-video', params: { key, maxSec: String(maxSec), ...(proof ? { proof: '1' } : {}) } });
}

export function resolveVideoCapture(key: string, uri: string, durationSec: number) {
  const h = videoHandlers.get(key);
  videoHandlers.delete(key);
  h?.(uri, durationSec);
}
