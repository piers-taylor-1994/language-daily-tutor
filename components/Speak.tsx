'use client';

import { useRef, useState } from 'react';
import { languageName, type LanguageCode } from '@/lib/languages';
import { listenLanguage, speakLanguage, speechInputSupported } from '@/lib/speech';
import { useTargetLanguage } from '@/lib/use-target-language';

export function SpeakButton({ text, language: requestedLanguage, onPlaybackStart, onPlaybackEnd }: { text: string; language?: LanguageCode; onPlaybackStart?: () => void; onPlaybackEnd?: () => void }) {
  const savedLanguage = useTargetLanguage();
  const language = requestedLanguage ?? savedLanguage;
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  return (
    <>
      <button type="button" className="icon-btn" onClick={() => { setError(''); setStatus(''); speakLanguage(text, language, setError, setStatus, { onStart: onPlaybackStart, onEnd: onPlaybackEnd }); }} aria-label={error || 'Play audio'} title={error || 'Play audio'}>
        🔊
      </button>
      {status && <span className="muted small" role="status">{status}</span>}
      {error && <span className="speech-error" role="alert">{error}</span>}
    </>
  );
}

export function MicButton({ onText, disabled, language: requestedLanguage }: { onText: (text: string) => void; disabled?: boolean; language?: LanguageCode }) {
  const savedLanguage = useTargetLanguage();
  const language = requestedLanguage ?? savedLanguage;
  const [listening, setListening] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);

  if (!speechInputSupported()) {
    return (
      <button type="button" className="icon-btn" disabled title="Speech input needs Chrome or Edge">
        🎙️
      </button>
    );
  }

  function toggle() {
    if (listening) {
      stopRef.current?.();
      return;
    }
    setListening(true);
    stopRef.current = listenLanguage(language, onText, () => {
      setListening(false);
      stopRef.current = null;
    });
  }

  return (
    <button
      type="button"
      className={`icon-btn${listening ? ' live' : ''}`}
      onClick={toggle}
      disabled={disabled}
      aria-label={listening ? 'Stop listening' : 'Speak your answer'}
      title={listening ? 'Stop listening' : `Speak your answer (${languageName(language)})`}
    >
      {listening ? '⏹' : '🎙️'}
    </button>
  );
}
