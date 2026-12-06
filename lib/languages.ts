import type { TargetLanguage } from './types';

export const LANGUAGES: Record<TargetLanguage, {
  name: string;
  nativeName: string;
  locale: string;
  script: string;
  romanization: string;
  starterLevel: string;
}> = {
  ko: { name: 'Korean', nativeName: '한국어', locale: 'ko-KR', script: 'Hangul', romanization: 'romanization', starterLevel: 'Hangul and a few common words' },
  zh: { name: 'Mandarin Chinese', nativeName: '中文（简体）', locale: 'zh-CN', script: 'Chinese characters', romanization: 'pinyin', starterLevel: 'pinyin and a few common words' },
};

export function targetLanguage(value: unknown): TargetLanguage {
  return value === 'zh' ? 'zh' : 'ko';
}

export function hasTargetScript(text: string, language: TargetLanguage): boolean {
  return language === 'zh' ? /[\u3400-\u9fff]/u.test(text) : /[\uac00-\ud7af]/u.test(text);
}
