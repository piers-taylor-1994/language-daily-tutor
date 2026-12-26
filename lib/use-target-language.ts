'use client';

import { useSyncExternalStore } from 'react';
import { DEFAULT_LANGUAGE, resolveLanguage, type LanguageCode } from './languages';

export const LANGUAGE_STORAGE_KEY = 'language-daily-tutor-language';
const LEGACY_LANGUAGE_STORAGE_KEY = 'korean-daily-tutor-language';

const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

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
  notify();
}

export function useTargetLanguage(): LanguageCode {
  return useSyncExternalStore(subscribe, readStoredLanguage, () => DEFAULT_LANGUAGE);
}
