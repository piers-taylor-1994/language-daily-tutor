'use client';

import { useState } from 'react';
import { post } from '@/lib/api';
import type { Progress } from '@/lib/types';

export function Setup({ onComplete }: { onComplete: (progress: Progress) => void }) {
  const [language, setLanguage] = useState<'ko' | 'zh'>('ko');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function start() {
    setBusy(true);
    setError('');
    try {
      localStorage.setItem('korean-daily-tutor-language', language);
      onComplete(await post<Progress>('/api/progress', { action: 'setup', targetLanguage: language }));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <section className="panel setup-panel">
      <h2>Welcome to your daily language quest!</h2>
      <p className="muted">Choose the language you want to learn. Your progress is saved locally on this computer.</p>
      <label className="setup-choice">
        <input type="radio" name="language" checked={language === 'ko'} onChange={() => setLanguage('ko')} />
        <span><strong>🇰🇷 Korean</strong><small>Hangul · Korean speech</small></span>
      </label>
      <label className="setup-choice">
        <input type="radio" name="language" checked={language === 'zh'} onChange={() => setLanguage('zh')} />
        <span><strong>🇨🇳 Mandarin Chinese</strong><small>Simplified characters · pinyin</small></span>
      </label>
      {error && <p className="error">{error}</p>}
      <button className="primary" onClick={start} disabled={busy}>{busy ? 'Setting up…' : 'Start learning'}</button>
    </section>
  );
}
