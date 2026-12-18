import { DEFAULT_LANGUAGE, languageDefinition, type LanguageCode } from './languages';

// Compare answers using the language's spacing rule. Punctuation and case are
// ignored; accents are kept so the AI checker can still teach them.
export function normalizeTarget(text: string, language: LanguageCode = DEFAULT_LANGUAGE): string {
  const { wordSpacing } = languageDefinition(language);
  const normalized = text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[.,!?~'"“”‘’。、，！？；：·¿¡;،؟।…—–-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return wordSpacing === 'none' ? normalized.replace(/\s+/g, '') : normalized;
}

export function isCorrect(guess: string, answer: string, alternatives: string[] = [], language: LanguageCode = DEFAULT_LANGUAGE): boolean {
  const normalized = normalizeTarget(guess, language);
  if (!normalized) return false;
  return [answer, ...alternatives].some((option) => normalizeTarget(option, language) === normalized);
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
