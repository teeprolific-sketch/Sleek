/**
 * Speech-to-text for "Go live" on phones, using the phone's own recogniser
 * (Apple Speech on iOS, Google on Android) through expo-speech-recognition.
 * Needs a development or store build: in Expo Go the native module is missing,
 * so the screen falls back to the keyboard's mic (or a demo phrase in demo builds).
 */
import type { ExpoSpeechRecognitionModule as Mod } from 'expo-speech-recognition';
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

/** Words the recogniser should expect (trades, Nigerian terms, Lagos places). */
const HINTS = ['gele', 'agbada', 'aso ebi', 'owambe', 'oblee', 'NEPA', 'gen', 'vulcanizer', 'fumigation', 'POP ceiling', 'inverter', 'borehole', 'jollof', 'Ladipo', 'Lekki', 'Yaba', 'Surulere', 'Ikeja', 'Ajah', 'Sleek'];

let mod: typeof Mod | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  mod = require('expo-speech-recognition').ExpoSpeechRecognitionModule as typeof Mod;
} catch {
  mod = null; // Expo Go: no native speech module
}

function available(): boolean {
  try {
    return !!mod && mod.isRecognitionAvailable();
  } catch {
    return false;
  }
}

export function voiceMode(): VoiceMode {
  if (available()) return 'native';
  return DEMO_CAPTURE ? 'demo' : 'keyboard';
}

const SAMPLE = 'My kitchen tap is leaking and water is everywhere, I need a plumber now';

function simulate(h: VoiceHandlers): Listening {
  const words = SAMPLE.split(' ');
  let i = 0;
  const timer = setInterval(() => {
    i += 1;
    h.onText(words.slice(0, i).join(' '), i >= words.length);
    if (i >= words.length) {
      clearInterval(timer);
      h.onEnd();
    }
  }, 170);
  return { stop: () => clearInterval(timer) };
}

export function startListening(h: VoiceHandlers): Listening | null {
  if (!available()) {
    if (DEMO_CAPTURE) return simulate(h);
    h.onError('Tap the mic on your keyboard and speak.');
    return null;
  }
  const m = mod!;
  const subs: { remove: () => void }[] = [];
  let ended = false;
  let triedFallback = false;
  const cleanup = () => subs.splice(0).forEach((s) => s.remove());
  const begin = (lang: string) =>
    m.start({ lang, interimResults: true, continuous: false, addsPunctuation: true, contextualStrings: HINTS, iosTaskHint: 'search' } as Parameters<typeof m.start>[0]);

  subs.push(
    m.addListener('result', (e) => h.onText((e.results[0]?.transcript ?? '').trim(), e.isFinal)),
    m.addListener('error', (e) => {
      // Nigerian English isn't on every phone: fall back to British English once.
      if (e.error === 'language-not-supported' && !triedFallback) {
        triedFallback = true;
        begin('en-GB');
        return;
      }
      if (e.error === 'aborted' || e.error === 'no-speech') return;
      ended = true;
      cleanup();
      h.onError(e.error === 'not-allowed' ? 'Allow the microphone and speech recognition in Settings, or type instead.' : e.error === 'network' ? 'No connection for voice right now. Type instead.' : 'We couldn’t hear that. Try again or type instead.');
    }),
    m.addListener('end', () => {
      if (ended) return;
      ended = true;
      cleanup();
      h.onEnd();
    }),
  );

  m.requestPermissionsAsync()
    .then((p) => {
      if (!p.granted) {
        ended = true;
        cleanup();
        h.onError('Allow the microphone and speech recognition in Settings, or type instead.');
        return;
      }
      begin('en-NG');
    })
    .catch(() => {
      ended = true;
      cleanup();
      h.onError('Voice isn’t available on this phone. Type instead.');
    });

  return { stop: () => m.stop() };
}
