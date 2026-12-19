/**
 * Speech-to-text for "Go live" on the web: the browser's SpeechRecognition
 * (Chrome, Edge, Safari), Nigerian English. Phones use voice.native.ts (the
 * phone's own recogniser). Demo builds "speak" a sample request so the whole
 * flow can be tried in the preview.
 */
import { Platform } from 'react-native';
import { DEMO_CAPTURE } from '../utils/demo';

export type VoiceMode = 'native' | 'web' | 'demo' | 'keyboard';

export interface VoiceHandlers {
  onText: (text: string, final: boolean) => void;
  onEnd: () => void;
  onError: (message: string) => void;
}

export interface Listening {
  stop: () => void;
}

const SAMPLES = [
  'My kitchen tap is leaking and water is everywhere, I need a plumber now',
  'There is no light in my sitting room, the socket is sparking',
  'I am moving to a new flat in Lekki this weekend and need help packing',
  'My car won’t start this morning, I think it is the battery',
  'I need makeup and gele for a wedding on Saturday',
];
let sampleIdx = 0;

type Rec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function webRecognizer(): (new () => Rec) | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function voiceMode(): VoiceMode {
  if (webRecognizer() && !DEMO_CAPTURE) return 'web';
  if (DEMO_CAPTURE) return 'demo';
  return 'keyboard';
}

function simulate(h: VoiceHandlers): Listening {
  const words = SAMPLES[sampleIdx++ % SAMPLES.length].split(' ');
  let i = 0;
  let stopped = false;
  const timer = setInterval(() => {
    if (stopped) return;
    i += 1;
    const done = i >= words.length;
    h.onText(words.slice(0, i).join(' '), done);
    if (done) {
      clearInterval(timer);
      h.onEnd();
    }
  }, 170);
  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
      h.onText(words.slice(0, Math.max(1, i)).join(' '), true);
      h.onEnd();
    },
  };
}

export function startListening(h: VoiceHandlers): Listening | null {
  const mode = voiceMode();
  if (mode === 'demo') return simulate(h);
  const R = webRecognizer();
  if (!R) {
    h.onError('Tap the mic on your keyboard and speak.');
    return null;
  }
  const rec = new R();
  rec.lang = 'en-NG';
  rec.interimResults = true;
  rec.continuous = false;
  rec.onresult = (e) => {
    let text = '';
    let final = false;
    for (let i = 0; i < e.results.length; i++) {
      text += e.results[i][0].transcript;
      final = e.results[i].isFinal;
    }
    h.onText(text.trim(), final);
  };
  rec.onerror = (e) => h.onError(e.error === 'not-allowed' ? 'Allow the microphone to talk to Sleek, or type instead.' : 'We couldn’t hear that. Try again or type instead.');
  rec.onend = () => h.onEnd();
  rec.start();
  return { stop: () => rec.stop() };
}
