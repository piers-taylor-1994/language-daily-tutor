'use client';

import { useEffect, useState } from 'react';
import { api } from './api';
import { setPreferredRate, setPreferredVoice } from './speech';
import { writeStoredLanguage } from './use-target-language';
import type { Progress } from './types';

// Preview pages load outside app/page.tsx, so they must apply the learner's
// saved speech preferences themselves before playing any audio.
export function useSavedSpeechSettings(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    api<Progress>('/api/progress')
      .then((progress) => {
        if (!active) return;
        if (progress.setupComplete) writeStoredLanguage(progress.settings.targetLanguage);
        setPreferredVoice(progress.settings.speechVoice);
        setPreferredRate(progress.settings.speechRate);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return ready;
}
