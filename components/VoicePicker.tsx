'use client';

import { useEffect, useState } from 'react';
import { post } from '@/lib/api';
import { languageGreeting, languageName } from '@/lib/languages';
import { availableSpeechVoices, setPreferredRate, setPreferredVoice, speakLanguage, type SpeechVoiceOption } from '@/lib/speech';
import { formatSpeechRate, MAX_SPEECH_RATE, MIN_SPEECH_RATE, normalizeSpeechRate, SPEECH_RATE_STEP } from '@/lib/speech-rate';
import type { Progress, Settings } from '@/lib/types';

type Props = {
  progress: Progress | null;
  onProgressChange: (progress: Progress) => void;
};

export function VoicePicker({ progress, onProgressChange }: Props) {
  const language = progress?.settings.targetLanguage;
  const [open, setOpen] = useState(false);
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
    if (!language) return;
    const synthesis = window.speechSynthesis;
    const update = () => {
      setVoices(availableSpeechVoices(language));
      setLoaded(true);
    };
    update();
    synthesis.addEventListener('voiceschanged', update);
    return () => synthesis.removeEventListener('voiceschanged', update);
  }, [language]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!progress || !language) return null;

  const saved = progress.settings.speechVoice;
  const selected = voices.some((voice) => voice.value === saved) ? saved : '';
  const savedRate = normalizeSpeechRate(progress.settings.speechRate);
  const rate = draftRate ?? savedRate;

  function close() {
    setOpen(false);
    setError('');
    setDraftRate(null);
  }

  async function commitRate(next: number) {
    if (!progress || !language) return;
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

  async function choose(voiceURI: string) {
    if (!progress || !language) return;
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

  return (
    <>
      <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Choose playback voice" title="Choose playback voice">🔊</button>
      {open && (
        <div className="modal-backdrop" onClick={close}>
          <div className="modal voice-modal" role="dialog" aria-modal="true" aria-labelledby="voice-modal-title" onClick={(e) => e.stopPropagation()}>
            <div className="panel-head">
              <div>
                <h2 id="voice-modal-title">Playback voice</h2>
                <p className="muted small">Pick a voice and speed to hear a preview for {languageName(language)}.</p>
              </div>
              <button className="icon-btn" onClick={close} aria-label="Close voice picker" title="Close">✕</button>
            </div>
            {supported ? (
              <>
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
                <div className="voice-options" role="radiogroup" aria-label="Playback voice">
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
              </>
            ) : (
              <p className="muted small">Speech playback is not available in this browser.</p>
            )}
            {supported && loaded && voices.length === 0 && (
              <p className="muted small">No {languageName(language)} voices found in this browser.</p>
            )}
            {saved && !selected && voices.length > 0 && (
              <p className="muted small">Saved voice unavailable; using automatic.</p>
            )}
            {error && <p className="error small" role="alert">{error}</p>}
            <div className="patch-notes-footer">
              <button className="primary" onClick={close}>Done</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
