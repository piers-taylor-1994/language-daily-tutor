import mapping from './language-mapping.json';

export type LanguageCode = keyof typeof mapping.languages;
export type LanguageDirection = 'ltr' | 'rtl';
export type WordSpacing = 'space' | 'none';

export type PromptExamples = {
  word: string;
  rule: string;
  construct: string;
  sentence: string;
  longSentence?: string;
};

export type LanguageDefinition = {
  name: string;
  nativeName: string;
  locale: string;
  script: string;
  characters: string;
  characterPattern: string;
  romanization: string;
  starterLevel: string;
  greeting: string;
  enabled: boolean;
  flag: string;
  direction: LanguageDirection;
  wordSpacing: WordSpacing;
  tokenValidation: 'prefix' | 'none';
  requiresRomanization: boolean;
  courseBadge: string;
  spriteHatArt?: string;
  spellingGuidance: string;
  courseGuidance: string;
  writingPrompt: string;
  inputPlaceholder: string;
  promptExamples: PromptExamples;
};

export const DEFAULT_LANGUAGE = mapping.defaultLanguage as LanguageCode;
export const LANGUAGES = mapping.languages as Record<LanguageCode, LanguageDefinition>;
export const LANGUAGE_CODES = Object.keys(LANGUAGES) as LanguageCode[];
export const ENABLED_LANGUAGE_CODES = LANGUAGE_CODES.filter((code) => LANGUAGES[code].enabled);

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LANGUAGES, value);
}

export function isEnabledLanguage(value: unknown): value is LanguageCode {
  return isLanguageCode(value) && LANGUAGES[value].enabled;
}

export function resolveLanguage(value: unknown, fallback: LanguageCode = DEFAULT_LANGUAGE): LanguageCode {
  return isLanguageCode(value) ? value : fallback;
}

export function resolveEnabledLanguage(value: unknown, fallback: LanguageCode = DEFAULT_LANGUAGE): LanguageCode {
  return isEnabledLanguage(value) ? value : fallback;
}

export function languageDefinition(value: unknown, fallback: LanguageCode = DEFAULT_LANGUAGE): LanguageDefinition {
  return LANGUAGES[resolveLanguage(value, fallback)];
}

export function languageName(value: unknown): string {
  return languageDefinition(value).name;
}

export function languageNativeName(value: unknown): string {
  return languageDefinition(value).nativeName;
}

export function languageLocale(value: unknown): string {
  return languageDefinition(value).locale;
}

export function languageGreeting(value: unknown): string {
  return languageDefinition(value).greeting;
}

export function languageFlag(value: unknown): string {
  return languageDefinition(value).flag;
}

export function languageDirection(value: unknown): LanguageDirection {
  return languageDefinition(value).direction;
}

export function languageWordSpacing(value: unknown): WordSpacing {
  return languageDefinition(value).wordSpacing;
}

export function languageWritingPrompt(value: unknown): string {
  return languageDefinition(value).writingPrompt;
}

export function languageInputPlaceholder(value: unknown): string {
  return languageDefinition(value).inputPlaceholder;
}

export function languagePromptExamples(value: unknown): PromptExamples {
  return languageDefinition(value).promptExamples;
}

// Kept for callers that validate a saved setting. Unknown codes resolve to the
// default language; this is the only place a fallback is chosen.
export function targetLanguage(value: unknown): LanguageCode {
  return resolveLanguage(value);
}

const patternCache = new Map<LanguageCode, RegExp>();

export function scriptPattern(language: unknown): RegExp {
  const code = resolveLanguage(language);
  let pattern = patternCache.get(code);
  if (!pattern) {
    pattern = new RegExp(languageDefinition(code).characterPattern, 'u');
    patternCache.set(code, pattern);
  }
  return pattern;
}

export function hasTargetScript(text: string, language: unknown): boolean {
  return scriptPattern(language).test(text);
}
