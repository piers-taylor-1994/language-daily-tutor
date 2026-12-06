'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_LANGUAGE, resolveLanguage, type LanguageCode } from './languages';

export const LANGUAGE_STORAGE_KEY = 'language-daily-tutor-language';
const LEGACY_LANGUAGE_STORAGE_KEY = 'korean-daily-tutor-language';

// localStorage is only a fast client cache. The server's data/language.json is canonical.
export function readStoredLanguage(): LanguageCode {
  if (typeof window === 'undefined') return DEFAULT_LANGUAGE;
  const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (stored) return resolveLanguage(stored);
  const legacy = localStorage.getItem(LEGACY_LANGUAGE_STORAGE_KEY);
  if (legacy) {
    const language = resolveLanguage(legacy);
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    localStorage.removeItem(LEGACY_LANGUAGE_STORAGE_KEY);
    return language;
  }
  return DEFAULT_LANGUAGE;
}

export function writeStoredLanguage(language: LanguageCode): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  localStorage.removeItem(LEGACY_LANGUAGE_STORAGE_KEY);
}

export function useTargetLanguage(): LanguageCode {
  const [language, setLanguage] = useState<LanguageCode>(DEFAULT_LANGUAGE);
  useEffect(() => {
    setLanguage(readStoredLanguage());
  }, []);
  return language;
}
