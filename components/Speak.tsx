'use client';

import { useRef, useState } from 'react';
import { listenKorean, speakKorean, speechInputSupported } from '@/lib/speech';

export function SpeakButton({ text }: { text: string }) {
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  return (
    <>
      <button type="button" className="icon-btn" onClick={() => { setError(''); setStatus(''); speakKorean(text, setError, setStatus); }} aria-label={error || 'Play audio'} title={error || 'Play audio'}>
        🔊
      </button>
      {status && <span className="muted small" role="status">{status}</span>}
      {error && <span className="speech-error" role="alert">{error}</span>}
    </>
  );
}

export function MicButton({ onText, disabled }: { onText: (text: string) => void; disabled?: boolean }) {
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
    stopRef.current = listenKorean(onText, () => {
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
      title={listening ? 'Stop listening' : 'Speak your answer (Korean)'}
    >
      {listening ? '⏹' : '🎙️'}
    </button>
  );
}
