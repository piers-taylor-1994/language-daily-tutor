'use client';

import { useEffect, useState } from 'react';
import { post } from '@/lib/api';
import { ENABLED_LANGUAGE_CODES, LANGUAGES, isEnabledLanguage, type LanguageCode } from '@/lib/languages';
import { readStoredLanguage, writeStoredLanguage } from '@/lib/use-target-language';
import type { Progress } from '@/lib/types';

export function Setup({ onComplete }: { onComplete: (progress: Progress) => void | Promise<void> }) {
  const [language, setLanguage] = useState<LanguageCode>(ENABLED_LANGUAGE_CODES[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const saved = readStoredLanguage();
    if (isEnabledLanguage(saved)) setLanguage(saved);
  }, []);

  async function start() {
    setBusy(true);
    setError('');
    try {
      writeStoredLanguage(language);
      const progress = await post<Progress>('/api/progress', { action: 'setup', targetLanguage: language });
      await onComplete(progress);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <section className="panel setup-panel">
      <h2>Welcome to your daily language quest!</h2>
      <p className="muted">Choose the language you want to learn. Your progress is saved locally on this computer.</p>
      {ENABLED_LANGUAGE_CODES.map((code) => {
        const definition = LANGUAGES[code];
        return (
          <label className="setup-choice" key={code}>
            <input type="radio" name="language" checked={language === code} onChange={() => setLanguage(code)} />
            <span>
              <strong>{definition.flag} {definition.name} <span className="muted">· {definition.nativeName}</span></strong>
              <small>{definition.script} · {definition.characters} · {definition.starterLevel}</small>
            </span>
          </label>
        );
      })}
      {error && <p className="error">{error}</p>}
      <button className="primary" onClick={start} disabled={busy}>{busy ? 'Setting up…' : 'Start learning'}</button>
    </section>
  );
}
