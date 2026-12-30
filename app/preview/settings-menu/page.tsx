'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckpointSettingsContent } from '@/components/CheckpointSettings';
import { api } from '@/lib/api';
import { checkpointStatus, DEFAULT_CHECKPOINT_EVERY, normalizeCheckpointEvery } from '@/lib/checkpoint';
import { languageDefinition } from '@/lib/languages';
import { availableSpeechVoices, setPreferredRate, setPreferredVoice, speakLanguage, type SpeechVoiceOption } from '@/lib/speech';
import { DEFAULT_SPEECH_RATE, formatSpeechRate, MAX_SPEECH_RATE, MIN_SPEECH_RATE, normalizeSpeechRate, SPEECH_RATE_STEP } from '@/lib/speech-rate';
import { sfxEnabled } from '@/lib/sfx';
import { applyTheme, currentTheme, type Theme } from '@/lib/theme';
import { useSavedSpeechSettings } from '@/lib/use-saved-speech';
import { useTargetLanguage } from '@/lib/use-target-language';
import type { Progress } from '@/lib/types';

type SettingsTab = 'voice' | 'checkpoints' | 'appearance';

const TABS: { id: SettingsTab; icon: string; label: string }[] = [
  { id: 'voice', icon: '🔊', label: 'Voice' },
  { id: 'checkpoints', icon: '🎯', label: 'Checkpoints' },
  { id: 'appearance', icon: '🎨', label: 'Appearance' },
];

type HelpTurn = { role: 'user' | 'assistant'; text: string };

function checkpointStatusText(progress: Progress | null, interval: number) {
  const normalized = normalizeCheckpointEvery(interval);
  if (progress?.setupComplete) {
    const status = checkpointStatus({ ...progress, settings: { ...progress.settings, checkpointEvery: normalized } });
    if (status.snoozedUntil) return `Skipped until ${status.snoozedUntil}.`;
    if (status.due) {
      return status.waitingForWords
        ? `Due now — waiting for 10 distinct saved items (you have ${status.savedCount}).`
        : 'Due now.';
    }
    return `Next checkpoint after ${status.lessonsUntilDue} more lesson${status.lessonsUntilDue === 1 ? '' : 's'}.`;
  }
  return `Next checkpoint after ${normalized} more lesson${normalized === 1 ? '' : 's'}.`;
}

export default function SettingsMenuPreviewPage() {
  const router = useRouter();
  useSavedSpeechSettings();
  const language = useTargetLanguage();
  const definition = languageDefinition(language);

  const [open, setOpen] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);
  const [tab, setTab] = useState<SettingsTab>('appearance');
  const [progress, setProgress] = useState<Progress | null>(null);

  const [theme, setTheme] = useState<Theme>('light');
  const [sound, setSound] = useState(true);

  const [voices, setVoices] = useState<SpeechVoiceOption[]>([]);
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [selectedVoice, setSelectedVoice] = useState('');
  const [savedVoice, setSavedVoice] = useState('');
  const [rate, setRate] = useState(DEFAULT_SPEECH_RATE);
  const [savedRate, setSavedRate] = useState(DEFAULT_SPEECH_RATE);
  const [speechError, setSpeechError] = useState('');
  const [speechStatus, setSpeechStatus] = useState('');

  const [checkpointEvery, setCheckpointEvery] = useState(DEFAULT_CHECKPOINT_EVERY);

  const [helpTurns, setHelpTurns] = useState<HelpTurn[]>([
    { role: 'user', text: `How do I pronounce ${definition.greeting}?` },
    { role: 'assistant', text: 'Try saying it slowly first, then at normal speed. Tap 🔊 beside any phrase in the app to hear it with your chosen voice.' },
  ]);
  const [helpQuestion, setHelpQuestion] = useState('');

  const tabRefs = useRef<Record<SettingsTab, HTMLButtonElement | null>>({
    voice: null,
    checkpoints: null,
    appearance: null,
  });

  useEffect(() => {
    setTheme(currentTheme());
    setSound(sfxEnabled());
  }, []);

  useEffect(() => {
    let active = true;
    api<Progress>('/api/progress')
      .then((next) => {
        if (!active) return;
        setProgress(next);
        const savedVoiceValue = next.settings.speechVoice ?? '';
        const savedRateValue = normalizeSpeechRate(next.settings.speechRate);
        setSelectedVoice(savedVoiceValue);
        setSavedVoice(savedVoiceValue);
        setRate(savedRateValue);
        setSavedRate(savedRateValue);
        setCheckpointEvery(normalizeCheckpointEvery(next.settings.checkpointEvery || DEFAULT_CHECKPOINT_EVERY));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechSupported(false);
      setVoicesLoaded(true);
      return;
    }
    const synthesis = window.speechSynthesis;
    const update = () => {
      setVoices(availableSpeechVoices(language));
      setVoicesLoaded(true);
    };
    update();
    synthesis.addEventListener('voiceschanged', update);
    return () => synthesis.removeEventListener('voiceschanged', update);
  }, [language]);

  useEffect(() => {
    if (!open && !helpOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (helpOpen) closeHelp();
      else close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => () => {
    setPreferredVoice(savedVoice);
    setPreferredRate(savedRate);
  }, [savedVoice, savedRate]);

  function close() {
    setOpen(false);
    setSpeechError('');
    setSpeechStatus('');
    setPreferredVoice(savedVoice);
    setPreferredRate(savedRate);
  }

  function closeHelp() {
    setHelpOpen(false);
  }

  function chooseTheme(next: Theme) {
    setTheme(next);
    applyTheme(next);
  }

  function previewVoice(voiceValue = selectedVoice, rateValue = rate) {
    if (!speechSupported) return;
    setSpeechError('');
    setSpeechStatus('');
    const normalizedRate = normalizeSpeechRate(rateValue);
    setPreferredVoice(voiceValue);
    setPreferredRate(normalizedRate);
    speakLanguage(definition.greeting, language, setSpeechError, setSpeechStatus, {
      onEnd: () => {
        setPreferredVoice(savedVoice);
        setPreferredRate(savedRate);
      },
    });
  }

  function chooseVoice(voiceValue: string) {
    setSelectedVoice(voiceValue);
    previewVoice(voiceValue, rate);
  }

  function onTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = TABS[nextIndex].id;
    setTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  }

  function askPreview() {
    const question = helpQuestion.trim();
    if (!question) return;
    setHelpTurns((turns) => [
      ...turns,
      { role: 'user', text: question },
      { role: 'assistant', text: 'This is a preview — in the app, the AI tutor answers using your lesson progress and saved phrases.' },
    ]);
    setHelpQuestion('');
  }

  const selected = voices.some((voice) => voice.value === selectedVoice) ? selectedVoice : '';
  const activeTab = TABS.find((item) => item.id === tab) ?? TABS[0];

  return (
    <main className="wrap checkpoint-preview settings-preview">
      <header className="top">
        <div>
          <p className="sprite-eyebrow">Settings menu preview</p>
          <h1>One cog, three settings sections</h1>
          <p className="muted small">
            Preview the new toolbar in {definition.name}. AI help stays its own button to the left of the settings cog, and the cog groups voice, checkpoints, sound, and theme. Leave stays beside them during a session. Nothing here changes your progress.
          </p>
        </div>
        <div className="top-actions">
          <button type="button" className="ghost" onClick={() => router.push('/')}>Back to app</button>
        </div>
      </header>

      <section className="panel settings-preview-stage">
        <div className="settings-preview-top">
          <div>
            <strong>{definition.name} Daily Tutor</strong>
            <p className="muted small">{definition.greeting} <span className="pill">Lv 4</span></p>
          </div>
          <div className="top-actions">
            <button type="button" className="icon-btn" onClick={() => setHelpOpen(true)} aria-label="Ask the AI tutor for help" title="Ask the AI tutor">✨</button>
            <button type="button" className="icon-btn" onClick={() => setOpen(true)} aria-label="Open settings" title="Settings">⚙️</button>
            <button type="button" className="ghost">Leave</button>
          </div>
        </div>
        <p className="muted small">AI help is its own button to the left of the cog, and Leave stays beside them during a session. Open settings to see the tabbed menu.</p>
        <div className="row">
          <button type="button" className="primary" onClick={() => setOpen(true)}>Open settings menu</button>
        </div>
      </section>

      <section className="checkpoint-preview-grid">
        <div className="checkpoint-preview-section">
          <h2>What changes</h2>
          <p className="muted small">🔊 Voice, 🎯 Checkpoints, 🔔 Sound, and 🌙 Theme move inside the cog. Each section lives behind a vertical tab on the left.</p>
        </div>
        <div className="checkpoint-preview-section">
          <h2>What stays</h2>
          <p className="muted small">✨ AI help remains its own button to the left of the cog and opens the full tutor chat. Voice and checkpoint settings still save as soon as you change them, and Leave remains outside the menu during a session.</p>
        </div>
      </section>

      {open && (
        <div className="modal-backdrop" onClick={close}>
          <div className="modal settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-modal-title" onClick={(e) => e.stopPropagation()}>
            <div className="panel-head">
              <div>
                <h2 id="settings-modal-title">Settings</h2>
                <p className="muted small">Playback, checkpoints, and appearance for {definition.name}.</p>
              </div>
              <button className="icon-btn" onClick={close} aria-label="Close settings" title="Close">✕</button>
            </div>

            <div className="settings-modal-body">
              <div className="settings-tabs" role="tablist" aria-orientation="vertical" aria-label="Settings sections">
                {TABS.map((item, index) => {
                  const isSelected = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      ref={(node) => { tabRefs.current[item.id] = node; }}
                      type="button"
                      role="tab"
                      id={`settings-tab-${item.id}`}
                      aria-selected={isSelected}
                      aria-controls={`settings-panel-${item.id}`}
                      tabIndex={isSelected ? 0 : -1}
                      className="settings-tab"
                      onClick={() => setTab(item.id)}
                      onKeyDown={(event) => onTabKeyDown(event, index)}
                    >
                      <span className="settings-tab-icon" aria-hidden="true">{item.icon}</span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div
                className="settings-panel"
                role="tabpanel"
                id={`settings-panel-${activeTab.id}`}
                aria-labelledby={`settings-tab-${activeTab.id}`}
                tabIndex={0}
              >
                {tab === 'voice' && (
                  <>
                    <div className="settings-section-head">
                      <h2>Playback voice</h2>
                      <p className="muted small">Pick a voice and speed to hear a preview for {definition.name}.</p>
                    </div>
                    {speechSupported ? (
                      <>
                        <div className="voice-speed">
                          <div className="voice-speed-head">
                            <label htmlFor="settings-preview-speed">Speed</label>
                            <output htmlFor="settings-preview-speed">{formatSpeechRate(rate)}</output>
                          </div>
                          <input
                            id="settings-preview-speed"
                            type="range"
                            min={MIN_SPEECH_RATE}
                            max={MAX_SPEECH_RATE}
                            step={SPEECH_RATE_STEP}
                            value={rate}
                            onChange={(e) => setRate(normalizeSpeechRate(e.target.value))}
                            onPointerUp={(e) => previewVoice(selectedVoice, normalizeSpeechRate(e.currentTarget.value))}
                            onKeyUp={(e) => previewVoice(selectedVoice, normalizeSpeechRate(e.currentTarget.value))}
                            aria-describedby="settings-preview-speed-hint"
                          />
                          <div className="voice-speed-scale muted small" aria-hidden="true">
                            <span>Slower</span>
                            <span>Faster</span>
                          </div>
                          <p id="settings-preview-speed-hint" className="muted small">Applies to spoken replies and roleplay.</p>
                        </div>
                        <div className="voice-options settings-voice-options" role="radiogroup" aria-label="Playback voice">
                          <button
                            type="button"
                            role="radio"
                            aria-checked={selected === ''}
                            className={`voice-option${selected === '' ? ' selected' : ''}`}
                            onClick={() => chooseVoice('')}
                            disabled={!voicesLoaded}
                          >
                            <span>Automatic ({definition.name})</span>
                          </button>
                          {voices.map((voice) => (
                            <button
                              type="button"
                              role="radio"
                              aria-checked={selected === voice.value}
                              className={`voice-option${selected === voice.value ? ' selected' : ''}`}
                              key={voice.value}
                              onClick={() => chooseVoice(voice.value)}
                              disabled={!voicesLoaded}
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
                    {speechSupported && voicesLoaded && voices.length === 0 && (
                      <p className="muted small">No {definition.name} voices found in this browser.</p>
                    )}
                    {savedVoice && !voices.some((voice) => voice.value === savedVoice) && voices.length > 0 && (
                      <p className="muted small">Saved voice unavailable; using automatic.</p>
                    )}
                    {speechStatus && <p className="muted small" role="status">{speechStatus}</p>}
                    {speechError && <p className="error small" role="alert">{speechError}</p>}
                  </>
                )}

                {tab === 'checkpoints' && (
                  <>
                    <div className="settings-section-head">
                      <h2>Checkpoints</h2>
                      <p className="muted small">Quick hard-recall checks from your saved words and phrases.</p>
                    </div>
                    <CheckpointSettingsContent
                      interval={checkpointEvery}
                      statusText={checkpointStatusText(progress, checkpointEvery)}
                      onChange={setCheckpointEvery}
                      inputId="settings-preview-checkpoint-every"
                    />
                  </>
                )}

                {tab === 'appearance' && (
                  <>
                    <div className="settings-section-head">
                      <h2>Appearance</h2>
                      <p className="muted small">Control the look and sound of the app on this device.</p>
                    </div>
                    <div className="settings-pref-list">
                      <label className="switch-row">
                        <input type="checkbox" checked={theme === 'dark'} onChange={(e) => chooseTheme(e.target.checked ? 'dark' : 'light')} />
                        <span>
                          <strong>Dark mode</strong>
                          <span className="muted small"> Use the darker palette for lessons and menus.</span>
                        </span>
                      </label>
                      <label className="switch-row">
                        <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} />
                        <span>
                          <strong>Sound effects</strong>
                          <span className="muted small"> Play chimes and effects during lessons.</span>
                        </span>
                      </label>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="settings-modal-footer">
              <span className="muted small">Preview only — learner settings and progress are not saved.</span>
              <button className="primary" onClick={close}>Done</button>
            </div>
          </div>
        </div>
      )}

      {helpOpen && (
        <div className="modal-backdrop" onClick={closeHelp}>
          <div className="modal help-modal" role="dialog" aria-modal="true" aria-labelledby="preview-help-title" onClick={(e) => e.stopPropagation()}>
            <div className="panel-head">
              <div>
                <h2 id="preview-help-title">Ask your AI tutor</h2>
                <p className="muted small">Ask about spelling, grammar, pronunciation, or anything blocking your practice.</p>
              </div>
              <button className="icon-btn" onClick={closeHelp} aria-label="Close AI tutor" title="Close">✕</button>
            </div>
            <div className="chat help-chat">
              {helpTurns.map((turn, index) => (
                <div key={index} className={`bubble ${turn.role === 'user' ? 'learner' : 'teacher'}`}>
                  {turn.role === 'user' ? turn.text : <div className="assistant-message"><p>{turn.text}</p></div>}
                </div>
              ))}
            </div>
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                askPreview();
              }}
            >
              <textarea
                className="grow"
                rows={1}
                value={helpQuestion}
                onChange={(e) => setHelpQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    askPreview();
                  }
                }}
                placeholder="e.g. Is this word correct here?"
              />
              <button className="primary" type="submit" disabled={!helpQuestion.trim()}>Ask</button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
