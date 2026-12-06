// Speech input is browser-native; clicked playback uses generated audio with
// native speech synthesis retained for autoplay calls.
import { DEFAULT_LANGUAGE, languageLocale, languageName, type LanguageCode } from './languages';

type RecognitionInstance = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: { 0: { 0: { transcript: string } } } }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type RecognitionCtor = new () => RecognitionInstance;

let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeAudio: HTMLAudioElement | null = null;
const audioUrls = new Map<string, string>();
const pendingAudio = new Map<string, Promise<string>>();
let playbackId = 0;

function getRecognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function speechInputSupported(): boolean {
  return typeof window !== 'undefined' && getRecognitionCtor() !== null;
}

// Returns a function that stops listening early.
export function listenLanguage(language: LanguageCode, onText: (text: string) => void, onEnd: () => void): () => void {
  const Ctor = getRecognitionCtor();
  if (!Ctor) {
    onEnd();
    return () => undefined;
  }
  const recognition = new Ctor();
  recognition.lang = languageLocale(language);
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (event) => onText(event.results[0][0].transcript);
  recognition.onerror = () => onEnd();
  recognition.onend = () => onEnd();
  recognition.start();
  return () => recognition.stop();
}

export function speakLanguage(
  text: string,
  language: LanguageCode = DEFAULT_LANGUAGE,
  onError?: (message: string) => void,
  onStatus?: (message: string) => void,
): void {
  if (!text.trim()) return;
  if (typeof window === 'undefined') return;

  const requestId = ++playbackId;
  activeAudio?.pause();
  activeAudio = null;

  // Autoplay calls happen outside a user gesture; keep those on native speech
  // to respect browser autoplay rules. Clicked speaker buttons use generated audio.
  if (!navigator.userActivation?.isActive) {
    speakWithBrowser(text, language, onError, onStatus);
    return;
  }

  void playGeneratedAudio(text, language, requestId, onError, onStatus);
}

async function playGeneratedAudio(
  text: string,
  language: LanguageCode,
  requestId: number,
  onError?: (message: string) => void,
  onStatus?: (message: string) => void,
) {
  try {
    const cacheKey = `${language}:${text}`;
    let pending = pendingAudio.get(cacheKey);
    if (!pending) {
      pending = fetch('/api/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language }),
      }).then(async (response) => {
        if (!response.ok) {
          const data = await response.json().catch(() => null);
          throw new Error(data?.error || `Audio request failed (${response.status}).`);
        }
        return URL.createObjectURL(await response.blob());
      }).then((url) => {
        audioUrls.set(cacheKey, url);
        if (audioUrls.size > 50) {
          const oldest = audioUrls.entries().next().value as [string, string] | undefined;
          if (oldest) {
            URL.revokeObjectURL(oldest[1]);
            audioUrls.delete(oldest[0]);
          }
        }
        return url;
      }).finally(() => pendingAudio.delete(cacheKey));
      pendingAudio.set(cacheKey, pending);
    }
    const url = audioUrls.get(cacheKey) ?? await pending;
    if (requestId !== playbackId) return;
    const audio = new Audio(url);
    activeAudio = audio;
    audio.onplay = () => onStatus?.('');
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
    };
    await audio.play();
  } catch (error) {
    if (requestId !== playbackId) return;
    onError?.((error as Error).message || 'Generated speech audio could not be played.');
  }
}

function speakWithBrowser(
  text: string,
  language: LanguageCode,
  onError?: (message: string) => void,
  onStatus?: (message: string) => void,
): void {
  if (!('speechSynthesis' in window)) {
    onError?.('Speech playback is not available in this browser.');
    return;
  }
  const synthesis = window.speechSynthesis;
  const loadedVoices = synthesis.getVoices();
  if (loadedVoices.length === 0) {
    onStatus?.('Waiting for Chrome to load its speech voices…');
    let finished = false;
    let timer = 0;
    const onVoicesChanged = () => {
      if (finished || synthesis.getVoices().length === 0) return;
      finished = true;
      window.clearTimeout(timer);
      synthesis.removeEventListener('voiceschanged', onVoicesChanged);
      speakWithBrowser(text, language, onError, onStatus);
    };
    synthesis.addEventListener('voiceschanged', onVoicesChanged);
    timer = window.setTimeout(() => {
      if (finished) return;
      finished = true;
      synthesis.removeEventListener('voiceschanged', onVoicesChanged);
      onError?.('Chrome did not load any speech voices. Check chrome://settings/accessibility and your system speech voices, then reload this page.');
    }, 8000);
    // Recheck after listening in case Chrome populated its list between calls.
    onVoicesChanged();
    return;
  }
  // Do not cancel the queue before speaking: on some browsers cancel() can
  // race with the new utterance and silence it. Keep this call synchronous for
  // browsers that require speech to start within the user's activation gesture.
  if (synthesis.paused) synthesis.resume();
  const utterance = new SpeechSynthesisUtterance(text);
  activeUtterance = utterance;
  const locale = languageLocale(language);
  utterance.lang = locale;
  utterance.rate = 0.9;
  const voices = loadedVoices;
  const voicePrefix = locale.split('-')[0].toLowerCase();
  const voice = voices.find((v) => v.lang.toLowerCase().startsWith(voicePrefix));
  const voicesReport = voices.map((v) => `${v.name} (${v.lang})`).join(', ') || 'none';
  // Keep the locale even when the browser has no explicitly listed voice.
  if (voice) utterance.voice = voice;
  const spokenName = languageName(language);
  onStatus?.(voice
    ? `Chrome selected ${spokenName} voice: ${voice.name} (${voice.lang}). Available voices: ${voicesReport}.`
    : `Chrome reports no ${spokenName} voice. Available voices: ${voicesReport}.`);
  const startTimer = window.setTimeout(() => {
    onError?.(`Chrome did not start speech playback. ${spokenName} voice: ${voice ? `${voice.name} (${voice.lang})` : 'none'}. Available voices: ${voicesReport}.`);
  }, 4000);
  utterance.onstart = () => {
    window.clearTimeout(startTimer);
    onStatus?.(`Chrome started speech using ${voice?.name ?? 'its default voice'}.`);
  };
  utterance.onerror = (event) => {
    window.clearTimeout(startTimer);
    if (activeUtterance === utterance) activeUtterance = null;
    if (event.error !== 'interrupted' && event.error !== 'canceled') {
      onError?.(`Speech playback failed (${event.error}). Check that your device has speech audio enabled.`);
    }
  };
  utterance.onend = () => {
    window.clearTimeout(startTimer);
    if (activeUtterance === utterance) activeUtterance = null;
  };
  synthesis.speak(utterance);
}
