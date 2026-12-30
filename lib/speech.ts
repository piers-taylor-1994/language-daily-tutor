// Speech input and playback are both browser-native.
import { DEFAULT_LANGUAGE, languageLocale, languageName, type LanguageCode } from './languages';
import { DEFAULT_SPEECH_RATE, normalizeSpeechRate } from './speech-rate';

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

export type SpeechPlaybackEvents = {
  onStart?: () => void;
  onEnd?: () => void;
};

export type SpeechPlaybackOptions = {
  voiceURI?: string;
  rate?: number;
};

let playbackId = 0;
let preferredVoiceURI = '';
let preferredRate = DEFAULT_SPEECH_RATE;

export type SpeechVoiceOption = {
  value: string;
  name: string;
  lang: string;
  gender: 'female' | 'male' | 'unknown';
  isDefault: boolean;
  label: string;
};

const FEMALE_NAMES = new Set([
  'zira', 'hazel', 'aria', 'jenny', 'michelle', 'ana', 'monica', 'mónica', 'paulina', 'elvira',
  'dalia', 'luciana', 'valentina', 'camila', 'sabina', 'helena', 'laura', 'lucia', 'lucía',
  'yuna', 'heami', 'sunhi', 'sora', 'kyoko', 'o-ren', 'tingting', 'ting-ting', 'meijia',
  'mei-jia', 'sinji', 'hanhan', 'yaoyao', 'huihui', 'xiaoxiao', 'lili', 'amelie', 'amélie',
  'audrey', 'marie', 'denise', 'jacqueline', 'celeste', 'celine', 'chantal', 'flo', 'grandma',
  'sandy', 'shelley', 'kathy', 'samantha', 'karen', 'moira', 'tessa', 'fiona', 'victoria',
  'allison', 'ava', 'susan', 'zoe', 'serena', 'kate', 'anna', 'nicky', 'joelle', 'siri',
]);
const MALE_NAMES = new Set([
  'david', 'mark', 'george', 'guy', 'ravi', 'diego', 'jorge', 'pablo', 'carlos', 'raul',
  'juan', 'alvaro', 'gonzalo', 'mateo', 'thomas', 'nicolas', 'henri', 'claude', 'jacques',
  'eddy', 'reed', 'rocko', 'alex', 'daniel', 'fred', 'albert', 'ralph', 'lee', 'rishi',
  'aaron', 'arthur', 'gordon', 'gookmin', 'minsu', 'jinho', 'yunxi', 'yunyang', 'kangkang',
  'danny', 'grandpa', 'junior',
]);

export function inferVoiceGender(name: string): 'female' | 'male' | 'unknown' {
  const lower = name.toLowerCase();
  if (lower.includes('female') || lower.includes('woman')) return 'female';
  if (lower.includes('male') || lower.includes('man')) return 'male';
  const tokens = lower.split(/[^a-z0-9-]+/).filter(Boolean);
  if (tokens.some((token) => FEMALE_NAMES.has(token))) return 'female';
  if (tokens.some((token) => MALE_NAMES.has(token))) return 'male';
  return 'unknown';
}

export function setPreferredVoice(voiceURI: string): void {
  preferredVoiceURI = voiceURI;
}

export function setPreferredRate(rate: number): void {
  preferredRate = normalizeSpeechRate(rate);
}

function voiceLabel(name: string, gender: 'female' | 'male' | 'unknown', isDefault: boolean): string {
  const genderLabel = gender === 'unknown' ? '' : ` · ${gender === 'female' ? 'Female' : 'Male'}`;
  return `${name}${genderLabel}${isDefault ? ' (default)' : ''}`;
}

function matchesLanguage(voice: SpeechSynthesisVoice, language: LanguageCode): boolean {
  const locale = languageLocale(language).toLowerCase();
  const voiceLang = voice.lang.toLowerCase();
  return voiceLang === locale || voiceLang.startsWith(locale.split('-')[0]);
}

export function availableSpeechVoices(language: LanguageCode): SpeechVoiceOption[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const locale = languageLocale(language).toLowerCase();
  const seen = new Set<string>();
  const options: SpeechVoiceOption[] = [];
  for (const voice of window.speechSynthesis.getVoices()) {
    if (!matchesLanguage(voice, language)) continue;
    // Some browsers expose the same installed voice more than once (for example
    // a local and a remote copy with different voice URIs).
    const key = `${voice.name.toLowerCase()}|${voice.lang.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const uri = voice.voiceURI || voice.name;
    const gender = inferVoiceGender(voice.name);
    options.push({
      value: uri,
      name: voice.name,
      lang: voice.lang,
      gender,
      isDefault: voice.default,
      label: voiceLabel(voice.name, gender, voice.default),
    });
  }
  return options.sort((a, b) =>
    Number(b.lang.toLowerCase() === locale) - Number(a.lang.toLowerCase() === locale)
    || Number(b.isDefault) - Number(a.isDefault)
    || a.name.localeCompare(b.name),
  );
}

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
  events?: SpeechPlaybackEvents,
  options?: SpeechPlaybackOptions,
): void {
  if (!text.trim()) {
    events?.onEnd?.();
    return;
  }
  if (typeof window === 'undefined') {
    events?.onEnd?.();
    return;
  }

  const requestId = ++playbackId;
  speakWithBrowser(text, language, requestId, onError, onStatus, events, options);
}

function speakWithBrowser(
  text: string,
  language: LanguageCode,
  requestId: number,
  onError?: (message: string) => void,
  onStatus?: (message: string) => void,
  events?: SpeechPlaybackEvents,
  options?: SpeechPlaybackOptions,
): void {
  if (!('speechSynthesis' in window)) {
    onError?.('Speech playback is not available in this browser.');
    events?.onEnd?.();
    return;
  }
  const synthesis = window.speechSynthesis;
  const loadedVoices = synthesis.getVoices();
  if (loadedVoices.length === 0) {
    onStatus?.('Loading browser speech voices…');
    let finished = false;
    let timer = 0;
    const onVoicesChanged = () => {
      if (finished || synthesis.getVoices().length === 0) return;
      finished = true;
      window.clearTimeout(timer);
      synthesis.removeEventListener('voiceschanged', onVoicesChanged);
      if (requestId !== playbackId) {
        events?.onEnd?.();
        return;
      }
      speakWithBrowser(text, language, requestId, onError, onStatus, events, options);
    };
    synthesis.addEventListener('voiceschanged', onVoicesChanged);
    timer = window.setTimeout(() => {
      if (finished) return;
      finished = true;
      synthesis.removeEventListener('voiceschanged', onVoicesChanged);
      onError?.('This browser did not load any speech voices. Check your system speech voices, then reload this page.');
      events?.onEnd?.();
    }, 8000);
    // Recheck after listening in case the browser populated its list between calls.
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
  const rate = options?.rate == null ? preferredRate : normalizeSpeechRate(options.rate);
  const preferredVoice = options?.voiceURI == null ? preferredVoiceURI : options.voiceURI;
  utterance.rate = rate;
  const normalizedLocale = locale.toLowerCase();
  const voicePrefix = normalizedLocale.split('-')[0];
  const matching = loadedVoices.filter((v) => {
    const voiceLang = v.lang.toLowerCase();
    return voiceLang === normalizedLocale || voiceLang.startsWith(voicePrefix);
  });
  const sorted = matching.sort((a, b) =>
    Number(b.lang.toLowerCase() === normalizedLocale) - Number(a.lang.toLowerCase() === normalizedLocale)
    || Number(b.default) - Number(a.default),
  );
  const preferred = preferredVoice
    ? sorted.find((v) => (v.voiceURI || v.name) === preferredVoice)
    : undefined;
  const voice = preferred ?? sorted[0];
  // Keep the locale even when the browser has no explicitly listed voice.
  if (voice) utterance.voice = voice;
  const spokenName = languageName(language);
  if (!voice) onStatus?.(`No ${spokenName} voice found; using the browser default.`);
  else if (preferredVoice && !preferred) {
    onStatus?.(`The selected ${spokenName} voice is unavailable; using ${voice.name}.`);
  }
  let playbackFinished = false;
  const finishPlayback = () => {
    if (playbackFinished) return;
    playbackFinished = true;
    events?.onEnd?.();
  };
  const startTimer = window.setTimeout(() => {
    onError?.(`Speech did not start for ${spokenName}. Check that your device has speech audio enabled.`);
    finishPlayback();
  }, 4000);
  utterance.onstart = () => {
    window.clearTimeout(startTimer);
    if (playbackFinished) return;
    onStatus?.('');
    events?.onStart?.();
  };
  utterance.onerror = (event) => {
    window.clearTimeout(startTimer);
    if (activeUtterance === utterance) activeUtterance = null;
    if (event.error !== 'interrupted' && event.error !== 'canceled') {
      onError?.(`Speech playback failed (${event.error}). Check that your device has speech audio enabled.`);
    }
    finishPlayback();
  };
  utterance.onend = () => {
    window.clearTimeout(startTimer);
    if (activeUtterance === utterance) activeUtterance = null;
    finishPlayback();
  };
  synthesis.speak(utterance);
}
