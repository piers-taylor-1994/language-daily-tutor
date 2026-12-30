import { DEFAULT_LANGUAGE, languageDefinition, type LanguageCode } from './languages';

function cleanText(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[.,!?~'"“”‘’。、，！？；：·¿¡;،؟।…—–-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Compare answers using the language's spacing rule. Punctuation and case are
// ignored; accents are kept so the AI checker can still teach them.
export function normalizeTarget(text: string, language: LanguageCode = DEFAULT_LANGUAGE): string {
  const normalized = cleanText(text);
  return languageDefinition(language).wordSpacing === 'none' ? normalized.replace(/\s+/g, '') : normalized;
}

export function normalizeEnglish(text: string): string {
  return cleanText(text);
}

export function isCorrect(guess: string, answer: string, alternatives: string[] = [], language: LanguageCode = DEFAULT_LANGUAGE): boolean {
  const normalized = normalizeTarget(guess, language);
  if (!normalized) return false;
  return [answer, ...alternatives].some((option) => normalizeTarget(option, language) === normalized);
}

export function isCorrectEnglish(guess: string, answer: string, alternatives: string[] = []): boolean {
  const normalized = normalizeEnglish(guess);
  if (!normalized) return false;
  return [answer, ...alternatives].some((option) => normalizeEnglish(option) === normalized);
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
