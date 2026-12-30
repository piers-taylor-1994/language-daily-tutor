'use client';

import { useEffect, useState } from 'react';
import { post } from '@/lib/api';
import { languageGreeting, languageName } from '@/lib/languages';
import { availableSpeechVoices, setPreferredRate, setPreferredVoice, speakLanguage, type SpeechVoiceOption } from '@/lib/speech';
import { formatSpeechRate, MAX_SPEECH_RATE, MIN_SPEECH_RATE, normalizeSpeechRate, SPEECH_RATE_STEP } from '@/lib/speech-rate';
import type { Progress, Settings } from '@/lib/types';

type Props = {
  progress: Progress;
  onProgressChange: (progress: Progress) => void;
};

export function VoiceSettingsContent({ progress, onProgressChange }: Props) {
  const language = progress.settings.targetLanguage;
  const [voices, setVoices] = useState<SpeechVoiceOption[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [supported, setSupported] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [draftRate, setDraftRate] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSupported(false);
      setLoaded(true);
      return;
    }
    const synthesis = window.speechSynthesis;
    const update = () => {
      setVoices(availableSpeechVoices(language));
      setLoaded(true);
    };
    update();
    synthesis.addEventListener('voiceschanged', update);
    return () => synthesis.removeEventListener('voiceschanged', update);
  }, [language]);

  const saved = progress.settings.speechVoice;
  const selected = voices.some((voice) => voice.value === saved) ? saved : '';
  const savedRate = normalizeSpeechRate(progress.settings.speechRate);
  const rate = draftRate ?? savedRate;

  async function commitRate(next: number) {
    const normalized = normalizeSpeechRate(next);
    setDraftRate(normalized);
    if (saving) return;
    if (normalized === savedRate) {
      setDraftRate(null);
      return;
    }
    setError('');
    setPreferredRate(normalized);
    speakLanguage(languageGreeting(language), language, setError);
    setSaving(true);
    try {
      const settings: Settings = { ...progress.settings, speechRate: normalized };
      onProgressChange(await post<Progress>('/api/progress', { action: 'settings', settings }));
      setDraftRate(null);
    } catch (e) {
      setPreferredRate(savedRate);
      setDraftRate(null);
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleAutoplay(enabled: boolean) {
    setError('');
    setSaving(true);
    try {
      const settings: Settings = { ...progress.settings, tutorSpeechEnabled: enabled };
      onProgressChange(await post<Progress>('/api/progress', { action: 'settings', settings }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function choose(voiceURI: string) {
    setError('');
    setPreferredVoice(voiceURI);
    speakLanguage(languageGreeting(language), language, setError);
    if (voiceURI === saved) return;
    setSaving(true);
    try {
      const settings: Settings = { ...progress.settings, speechVoice: voiceURI };
      onProgressChange(await post<Progress>('/api/progress', { action: 'settings', settings }));
    } catch (e) {
      setPreferredVoice(progress.settings.speechVoice);
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (!supported) {
    return <p className="muted small">Speech playback is not available in this browser.</p>;
  }

  return (
    <>
      <label className="switch-row">
        <input
          type="checkbox"
          checked={progress.settings.tutorSpeechEnabled !== false}
          onChange={(e) => void toggleAutoplay(e.target.checked)}
          disabled={saving}
        />
        <span>
          <strong>Read replies aloud</strong>
          <span className="muted small"> Automatically speak the tutor&apos;s roleplay replies.</span>
        </span>
      </label>
      <div className="voice-speed">
        <div className="voice-speed-head">
          <label htmlFor="speech-speed">Speed</label>
          <output htmlFor="speech-speed">{formatSpeechRate(rate)}</output>
        </div>
        <input
          id="speech-speed"
          type="range"
          min={MIN_SPEECH_RATE}
          max={MAX_SPEECH_RATE}
          step={SPEECH_RATE_STEP}
          value={rate}
          onChange={(e) => setDraftRate(normalizeSpeechRate(e.target.value))}
          onPointerUp={(e) => void commitRate(normalizeSpeechRate(e.currentTarget.value))}
          onKeyUp={(e) => void commitRate(normalizeSpeechRate(e.currentTarget.value))}
          onBlur={(e) => void commitRate(normalizeSpeechRate(e.currentTarget.value))}
          disabled={saving}
          aria-describedby="speech-speed-hint"
        />
        <div className="voice-speed-scale muted small" aria-hidden="true">
          <span>Slower</span>
          <span>Faster</span>
        </div>
        <p id="speech-speed-hint" className="muted small">Applies to spoken replies and roleplay.</p>
      </div>
      <div className="voice-options settings-voice-options" role="radiogroup" aria-label="Playback voice">
        <button
          type="button"
          role="radio"
          aria-checked={selected === ''}
          className={`voice-option${selected === '' ? ' selected' : ''}`}
          onClick={() => void choose('')}
          disabled={saving || !loaded}
        >
          <span>Automatic ({languageName(language)})</span>
        </button>
        {voices.map((voice) => (
          <button
            type="button"
            role="radio"
            aria-checked={selected === voice.value}
            className={`voice-option${selected === voice.value ? ' selected' : ''}`}
            key={voice.value}
            onClick={() => void choose(voice.value)}
            disabled={saving || !loaded}
          >
            <span>{voice.label}</span>
            <small className="muted">{voice.lang}</small>
          </button>
        ))}
      </div>
      {loaded && voices.length === 0 && (
        <p className="muted small">No {languageName(language)} voices found in this browser.</p>
      )}
      {saved && !selected && voices.length > 0 && (
        <p className="muted small">Saved voice unavailable; using automatic.</p>
      )}
      {error && <p className="error small" role="alert">{error}</p>}
    </>
  );
}
