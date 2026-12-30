'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LearnerSpriteIllustration } from '@/components/LearnerSpriteIllustration';
import { RoleplaySprite } from '@/components/RoleplaySprite';
import { SettingsMenu } from '@/components/SettingsMenu';
import { api } from '@/lib/api';
import { levelOf } from '@/lib/game';
import {
  DEFAULT_LEARNER_APPEARANCE,
  isDefaultLearnerAppearance,
  LEARNER_ACCENT_OPTIONS,
  LEARNER_EXPRESSION_OPTIONS,
  LEARNER_EYES_OPTIONS,
  LEARNER_EAR_PIERCING_OPTIONS,
  LEARNER_EAR_SIZE_OPTIONS,
  LEARNER_EYEBROW_OPTIONS,
  LEARNER_EYEWEAR_OPTIONS,
  LEARNER_HAIR_COLOR_OPTIONS,
  LEARNER_HAIR_OPTIONS,
  LEARNER_HEADWEAR_OPTIONS,
  LEARNER_SKIN_OPTIONS,
  LEARNER_NOSE_OPTIONS,
  learnerAppearanceSummary,
  type LearnerSpriteAppearance,
} from '@/lib/learner-sprite-preview';
import { languageDefinition } from '@/lib/languages';
import type { Progress } from '@/lib/types';
import { availableSpeechVoices, speakLanguage, type SpeechVoiceOption } from '@/lib/speech';
import {
  DEFAULT_SPEECH_RATE,
  formatSpeechRate,
  MAX_SPEECH_RATE,
  MIN_SPEECH_RATE,
  normalizeSpeechRate,
  SPEECH_RATE_STEP,
} from '@/lib/speech-rate';
import { useSavedSpeechSettings } from '@/lib/use-saved-speech';
import { useTargetLanguage } from '@/lib/use-target-language';

const TUTOR_REPLY_PAUSE_MS = 650;

type SpriteSample = { target: string; english: string };
type PlaybackState = { kind: 'sample' | 'demo'; speaker: 'learner' | 'tutor' | null } | null;

function parseMappingSample(value: string | undefined, fallback: SpriteSample): SpriteSample {
  const [target, ...english] = (value ?? '').split('=');
  return {
    target: target.trim() || fallback.target,
    english: english.join('=').trim() || fallback.english,
  };
}

function LearnerSpriteView({
  appearance,
  speaking,
  large = false,
}: {
  appearance: LearnerSpriteAppearance;
  speaking: boolean;
  large?: boolean;
}) {
  const [frame, setFrame] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!speaking || reducedMotion) {
      setFrame(0);
      return;
    }
    const timer = window.setInterval(() => setFrame((current) => (current + 1) % 3), 130);
    return () => window.clearInterval(timer);
  }, [speaking, reducedMotion]);

  return (
    <div
      className={`roleplay-sprite learner-sprite learner-accent-${appearance.accent}${large ? ' learner-sprite-large' : ''}${speaking ? ' is-speaking' : ''}`}
      aria-hidden="true"
    >
      <LearnerSpriteIllustration
        appearance={appearance}
        mouthFrame={speaking ? (reducedMotion ? 1 : frame) : 0}
      />
    </div>
  );
}

function VisualOptionGroup<T extends string>({
  title,
  options,
  value,
  previewAppearance,
  onChange,
  lockedLabel,
  className = '',
}: {
  title: string;
  options: readonly { id: T; label: string }[];
  value: T;
  previewAppearance: (id: T) => LearnerSpriteAppearance;
  onChange: (id: T) => void;
  lockedLabel?: (id: T) => string | null;
  className?: string;
}) {
  const titleId = `learner-option-${title.toLowerCase().replaceAll(' ', '-')}`;
  return (
    <div className={`sprite-option-group${className ? ` ${className}` : ''}`}>
      <h3 id={titleId}>{title}</h3>
      <div className="sprite-option-grid learner-visual-option-grid" role="radiogroup" aria-labelledby={titleId}>
        {options.map((option) => {
          const selected = option.id === value;
          const lockText = lockedLabel?.(option.id) ?? null;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={lockText ? `${option.label}, locked; ${lockText}` : option.label}
              className={`learner-visual-option${selected ? ' selected' : ''}${lockText ? ' is-locked' : ''}`}
              disabled={Boolean(lockText)}
              onClick={() => onChange(option.id)}
            >
              <LearnerSpriteView appearance={previewAppearance(option.id)} speaking={false} />
              <span className="learner-visual-option-label">
                <span className="learner-visual-option-name">
                  {option.label}
                </span>
                {lockText && <small className="learner-option-lock">🔒 {lockText}</small>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function MySpritePreviewPage() {
  const router = useRouter();
  const speechReady = useSavedSpeechSettings();
  const language = useTargetLanguage();
  const definition = languageDefinition(language);

  const [appearance, setAppearance] = useState<LearnerSpriteAppearance>(DEFAULT_LEARNER_APPEARANCE);
  const [learnerLevel, setLearnerLevel] = useState(1);
  const [previewLevelOverride, setPreviewLevelOverride] = useState<number | null>(null);
  const previewLevel = previewLevelOverride ?? learnerLevel;
  const maxHatPreviewLevel = (LEARNER_HEADWEAR_OPTIONS.length - 1) * 10;
  const headwearUsesAccent = ['beanie', 'cap', 'topHat', 'fedora', 'headset', 'bandana'].includes(appearance.headwear);

  useEffect(() => {
    let active = true;
    api<Progress>('/api/progress')
      .then((progress) => {
        if (active) setLearnerLevel(levelOf(progress.xp));
      })
      .catch(() => {
        if (active) setLearnerLevel(1);
      });
    return () => {
      active = false;
    };
  }, [language]);

  const shortSample = parseMappingSample(definition.promptExamples.sentence, {
    target: definition.greeting,
    english: 'Hello!',
  });
  const longSample = parseMappingSample(definition.promptExamples.longSentence, shortSample);
  const tutorSample = longSample.target !== shortSample.target
    ? longSample
    : { target: definition.greeting, english: 'Hello!' };
  const examples = [
    { id: 'short', label: 'Short line', ...shortSample },
    ...(longSample.target !== shortSample.target
      ? [{ id: 'long', label: 'Long reply', ...longSample }]
      : []),
    { id: 'unusual', label: 'Unusual string', target: 'zzz ??? 123', english: '' },
    { id: 'english', label: 'English text', target: 'Hello, this is a test.', english: '' },
  ];
  const defaultSample = shortSample;

  const [sample, setSample] = useState(defaultSample.target);
  const [sampleEnglish, setSampleEnglish] = useState(defaultSample.english);

  useEffect(() => {
    setSample(defaultSample.target);
    setSampleEnglish(defaultSample.english);
  }, [defaultSample.target, defaultSample.english]);

  const [voices, setVoices] = useState<SpeechVoiceOption[]>([]);
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [learnerVoice, setLearnerVoice] = useState('');
  const [learnerRate, setLearnerRate] = useState(DEFAULT_SPEECH_RATE);

  const [playback, setPlayback] = useState<PlaybackState>(null);
  const [speechError, setSpeechError] = useState('');
  const [speechStatus, setSpeechStatus] = useState('');
  const playbackTokenRef = useRef(0);
  const pauseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechSupported(false);
      setVoicesLoaded(true);
      setVoices([]);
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
    setLearnerVoice('');
  }, [language]);

  useEffect(() => () => {
    playbackTokenRef.current += 1;
    if (pauseTimerRef.current !== null) window.clearTimeout(pauseTimerRef.current);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  function clearPauseTimer() {
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
  }

  function stopPlayback() {
    playbackTokenRef.current += 1;
    clearPauseTimer();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlayback(null);
    setSpeechStatus('');
  }

  function startPlayback(kind: 'sample' | 'demo'): number {
    playbackTokenRef.current += 1;
    const token = playbackTokenRef.current;
    clearPauseTimer();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const synthesis = window.speechSynthesis;
      if (synthesis.speaking || synthesis.pending) synthesis.cancel();
    }
    setSpeechError('');
    setSpeechStatus('');
    setPlayback({ kind, speaker: null });
    return token;
  }

  const selectedVoice = voices.some((voice) => voice.value === learnerVoice) ? learnerVoice : '';
  const selectedVoiceLabel = voices.find((voice) => voice.value === selectedVoice)?.label
    ?? `Automatic (${definition.name})`;

  const learnerSpeaking = playback?.speaker === 'learner';
  const tutorSpeaking = playback?.speaker === 'tutor';
  const demoRunning = playback?.kind === 'demo';
  const sampleRunning = playback?.kind === 'sample';

  const demoStatusText = playback === null
    ? 'Ready'
    : playback.kind === 'sample'
      ? (playback.speaker === 'learner' ? 'Playing sample…' : 'Starting sample…')
      : playback.speaker === 'learner'
        ? 'Learner speaking…'
        : playback.speaker === 'tutor'
          ? 'Tutor speaking…'
          : 'Waiting before tutor reply…';

  const learnerDemoText = sample.trim() || definition.greeting;
  const learnerDemoEnglish = sample.trim() ? sampleEnglish : '';

  function updateAppearance<K extends keyof LearnerSpriteAppearance>(
    key: K,
    value: LearnerSpriteAppearance[K],
  ) {
    setAppearance((current) => ({ ...current, [key]: value }));
  }

  function chooseSample(next: SpriteSample) {
    if (playback) stopPlayback();
    setSample(next.target);
    setSampleEnglish(next.english);
  }

  function editSample(value: string) {
    if (playback) stopPlayback();
    setSample(value);
    setSampleEnglish('');
  }

  function playSample() {
    if (!speechSupported || !sample.trim()) return;
    const token = startPlayback('sample');
    const onError = (message: string) => {
      if (playbackTokenRef.current === token) setSpeechError(message);
    };
    const onStatus = (message: string) => {
      if (playbackTokenRef.current === token) setSpeechStatus(message);
    };
    speakLanguage(sample, language, onError, onStatus, {
      onStart: () => {
        if (playbackTokenRef.current === token) setPlayback({ kind: 'sample', speaker: 'learner' });
      },
      onEnd: () => {
        if (playbackTokenRef.current !== token) return;
        setPlayback((current) => (current?.kind === 'sample' ? null : current));
      },
    }, { voiceURI: selectedVoice, rate: learnerRate });
  }

  function playDemo() {
    if (!speechSupported) return;
    const token = startPlayback('demo');
    const onError = (message: string) => {
      if (playbackTokenRef.current === token) setSpeechError(message);
    };
    const onStatus = (message: string) => {
      if (playbackTokenRef.current === token) setSpeechStatus(message);
    };
    const speakTutorReply = () => {
      if (playbackTokenRef.current !== token) return;
      speakLanguage(tutorSample.target || definition.greeting, language, onError, onStatus, {
        onStart: () => {
          if (playbackTokenRef.current === token) setPlayback({ kind: 'demo', speaker: 'tutor' });
        },
        onEnd: () => {
          if (playbackTokenRef.current === token) setPlayback(null);
        },
      });
    };
    speakLanguage(learnerDemoText, language, onError, onStatus, {
      onStart: () => {
        if (playbackTokenRef.current === token) setPlayback({ kind: 'demo', speaker: 'learner' });
      },
      onEnd: () => {
        if (playbackTokenRef.current !== token) return;
        setPlayback({ kind: 'demo', speaker: null });
        clearPauseTimer();
        pauseTimerRef.current = window.setTimeout(() => {
          pauseTimerRef.current = null;
          speakTutorReply();
        }, TUTOR_REPLY_PAUSE_MS);
      },
    }, { voiceURI: selectedVoice, rate: learnerRate });
  }

  const isDefaultAppearance = isDefaultLearnerAppearance(appearance);

  return (
    <main className="wrap checkpoint-preview">
      <header className="top">
        <div>
          <p className="sprite-eyebrow">Learner sprite preview</p>
          <h1>Make your learner sprite</h1>
          <p className="muted small">
            Preview a customizable sprite for your own roleplay replies in {definition.name}. Everything on this page is temporary: choices are not saved and reset when you leave.
          </p>
        </div>
        <div className="top-actions">
          <SettingsMenu />
          <button type="button" className="ghost" onClick={() => router.push('/')}>Back to app</button>
        </div>
      </header>

      <section className="panel">
        <div className="panel-head">
          <div>
            <p className="sprite-eyebrow">Appearance</p>
            <h2>Design your learner</h2>
            <p className="muted small">Layer hair and headwear independently. Close-fitting hats tuck hair underneath; headsets and bandanas leave it visible.</p>
          </div>
          <button
            type="button"
            className="ghost"
            onClick={() => setAppearance(DEFAULT_LEARNER_APPEARANCE)}
            disabled={isDefaultAppearance}
          >
            Reset to default
          </button>
        </div>

        <div className="learner-sprite-stage">
          <LearnerSpriteView appearance={appearance} speaking={learnerSpeaking} large />
          <div className="learner-sprite-stage-copy">
            <strong className="muted small">{learnerSpeaking ? 'Speaking preview' : 'Live preview'}</strong>
            <p className="small">{learnerAppearanceSummary(appearance)}</p>
            <p className="muted small">Head-only preview. The turn preview below shows this look at roleplay size.</p>
          </div>
        </div>

        <div className="sprite-option-groups">
          <h3 className="sprite-option-section-title">Core features</h3>
          <VisualOptionGroup
            title="Hair"
            options={LEARNER_HAIR_OPTIONS}
            value={appearance.hair}
            previewAppearance={(hair) => ({ ...appearance, hair })}
            onChange={(hair) => updateAppearance('hair', hair)}
          />
          <VisualOptionGroup
            title="Eyes"
            options={LEARNER_EYES_OPTIONS}
            value={appearance.eyes}
            previewAppearance={(eyes) => ({ ...appearance, eyes })}
            onChange={(id) => updateAppearance('eyes', id)}
          />
          <VisualOptionGroup
            title="Ear size"
            options={LEARNER_EAR_SIZE_OPTIONS}
            value={appearance.earSize}
            previewAppearance={(earSize) => ({ ...appearance, earSize })}
            onChange={(earSize) => updateAppearance('earSize', earSize)}
          />
          <VisualOptionGroup
            title="Eyebrows"
            options={LEARNER_EYEBROW_OPTIONS}
            value={appearance.eyebrows}
            previewAppearance={(eyebrows) => ({ ...appearance, eyebrows })}
            onChange={(eyebrows) => updateAppearance('eyebrows', eyebrows)}
          />
          <VisualOptionGroup
            title="Nose"
            options={LEARNER_NOSE_OPTIONS}
            value={appearance.nose}
            previewAppearance={(nose) => ({ ...appearance, nose })}
            onChange={(nose) => updateAppearance('nose', nose)}
          />
          <h3 className="sprite-option-section-title">Add-ons &amp; styling</h3>
          <div className="sprite-option-section-note learner-level-preview">
            <span>Previewing level {previewLevel}. Hats unlock every 10 levels.</span>
            <div className="row" role="group" aria-label="Preview hat unlock level">
              <button type="button" className="ghost" aria-pressed={previewLevelOverride === null} onClick={() => setPreviewLevelOverride(null)}>My level ({learnerLevel})</button>
              <button type="button" className="ghost" aria-pressed={previewLevelOverride === maxHatPreviewLevel} onClick={() => setPreviewLevelOverride(maxHatPreviewLevel)}>Max level ({maxHatPreviewLevel})</button>
            </div>
          </div>
          <VisualOptionGroup
            title="Headwear"
            options={LEARNER_HEADWEAR_OPTIONS}
            value={appearance.headwear}
            previewAppearance={(headwear) => ({ ...appearance, headwear })}
            onChange={(headwear) => updateAppearance('headwear', headwear)}
            className="learner-headwear-group"
            lockedLabel={(id) => {
              if (id === 'none') return null;
              const unlockLevel = LEARNER_HEADWEAR_OPTIONS.findIndex((option) => option.id === id) * 10;
              return previewLevel >= unlockLevel ? null : `Unlocks at level ${unlockLevel}`;
            }}
          />
          {headwearUsesAccent && (
            <VisualOptionGroup
              title="Hat colour"
              options={LEARNER_ACCENT_OPTIONS}
              value={appearance.accent}
              previewAppearance={(accent) => ({ ...appearance, accent })}
              onChange={(accent) => updateAppearance('accent', accent)}
            />
          )}
          <VisualOptionGroup
            title="Ear piercing"
            options={LEARNER_EAR_PIERCING_OPTIONS}
            value={appearance.earPiercing}
            previewAppearance={(earPiercing) => ({ ...appearance, earPiercing })}
            onChange={(earPiercing) => updateAppearance('earPiercing', earPiercing)}
          />
          <VisualOptionGroup
            title="Eyewear"
            options={LEARNER_EYEWEAR_OPTIONS}
            value={appearance.eyewear}
            previewAppearance={(eyewear) => ({ ...appearance, eyewear })}
            onChange={(id) => updateAppearance('eyewear', id)}
          />
          <VisualOptionGroup
            title="Skin tone"
            options={LEARNER_SKIN_OPTIONS}
            value={appearance.skin}
            previewAppearance={(skin) => ({ ...appearance, skin })}
            onChange={(skin) => updateAppearance('skin', skin)}
          />
          <VisualOptionGroup
            title="Hair color"
            options={LEARNER_HAIR_COLOR_OPTIONS}
            value={appearance.hairColor}
            previewAppearance={(hairColor) => ({ ...appearance, hairColor })}
            onChange={(hairColor) => updateAppearance('hairColor', hairColor)}
          />
          <VisualOptionGroup
            title="Expression"
            options={LEARNER_EXPRESSION_OPTIONS}
            value={appearance.expression}
            previewAppearance={(expression) => ({ ...appearance, expression })}
            onChange={(id) => updateAppearance('expression', id)}
          />
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <p className="sprite-eyebrow">Voice and timing</p>
            <h2>Hear your learner voice</h2>
            <p className="muted small">Preview your voice and see how a learner turn and tutor reply fit together. Preview choices do not change your saved tutor voice, speed, or progress.</p>
          </div>
        </div>

        {!speechReady ? (
          <p className="muted small">Loading your saved language…</p>
        ) : (
          <>
            {speechSupported ? (
              <>
                <div className="voice-speed">
                  <div className="voice-speed-head">
                    <label htmlFor="learner-speech-speed">Learner speed</label>
                    <output htmlFor="learner-speech-speed">{formatSpeechRate(learnerRate)}</output>
                  </div>
                  <input
                    id="learner-speech-speed"
                    type="range"
                    min={MIN_SPEECH_RATE}
                    max={MAX_SPEECH_RATE}
                    step={SPEECH_RATE_STEP}
                    value={learnerRate}
                    onChange={(event) => setLearnerRate(normalizeSpeechRate(event.target.value))}
                    aria-describedby="learner-speech-speed-hint"
                  />
                  <div className="voice-speed-scale muted small" aria-hidden="true">
                    <span>Slower</span>
                    <span>Faster</span>
                  </div>
                  <p id="learner-speech-speed-hint" className="muted small">Preview only. Changes apply to your next preview playback.</p>
                </div>

                <div className="voice-options settings-voice-options" role="radiogroup" aria-label="Learner voice">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selectedVoice === ''}
                    className={`voice-option${selectedVoice === '' ? ' selected' : ''}`}
                    onClick={() => setLearnerVoice('')}
                    disabled={!voicesLoaded}
                  >
                    <span>Automatic ({definition.name})</span>
                  </button>
                  {voices.map((voice) => (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selectedVoice === voice.value}
                      className={`voice-option${selectedVoice === voice.value ? ' selected' : ''}`}
                      key={voice.value}
                      onClick={() => setLearnerVoice(voice.value)}
                      disabled={!voicesLoaded}
                    >
                      <span>{voice.label}</span>
                      <small className="muted">{voice.lang}</small>
                    </button>
                  ))}
                </div>
                {voicesLoaded && voices.length === 0 && (
                  <p className="muted small">No {definition.name} voices found in this browser.</p>
                )}
              </>
            ) : (
              <p className="muted small">Speech playback is not available in this browser.</p>
            )}

            <div className="sprite-sample">
              <label htmlFor="learner-sample"><strong>Sample line</strong></label>
              <textarea
                id="learner-sample"
                rows={2}
                value={sample}
                onChange={(event) => editSample(event.target.value)}
              />
              <div className="sprite-examples" role="group" aria-label="Sample examples">
                <span className="muted small">Examples:</span>
                {examples.map((example) => (
                  <button
                    type="button"
                    className={`sprite-example-button${sample === example.target && sampleEnglish === example.english ? ' is-active' : ''}`}
                    key={example.id}
                    onClick={() => chooseSample(example)}
                  >
                    {example.label}
                  </button>
                ))}
              </div>
              <p className="muted small">Speaks the exact text above, including typos and English text. Playback uses browser speech synthesis; no audio is recorded or sent to a speech-generation endpoint.</p>
              <div className="row">
                <button
                  type="button"
                  className="primary"
                  onClick={sampleRunning ? stopPlayback : playSample}
                  disabled={!speechSupported || (!sampleRunning && (demoRunning || !sample.trim()))}
                >
                  {sampleRunning ? '■ Stop sample' : '▶ Play sample'}
                </button>
                <span className="muted small">Voice: {selectedVoiceLabel} · Speed: {formatSpeechRate(learnerRate)}</span>
              </div>
            </div>

            {speechStatus && <p className="muted small" role="status">{speechStatus}</p>}
            {speechError && <p className="error small" role="alert">{speechError}</p>}

            <div className="learner-turn-divider" />

            <div className="sprite-roleplay-preview">
              <div className="panel-head">
                <div>
                  <h3>Roleplay turn preview</h3>
                  <p className="muted small">The learner speaks first, then the tutor replies after a {TUTOR_REPLY_PAUSE_MS} ms pause.</p>
                </div>
                <span className="sprite-state" role="status" aria-live="polite">{demoStatusText}</span>
              </div>

              <div className="chat sprite-roleplay-chat" aria-label="Sample roleplay transcript">
                <div className="roleplay-learner-row">
                  <div className="bubble learner">
                    <div className="target-text" lang={language}>{learnerDemoText}</div>
                    {learnerDemoEnglish && <div className="small muted">{learnerDemoEnglish}</div>}
                  </div>
                  <LearnerSpriteView appearance={appearance} speaking={learnerSpeaking} />
                </div>
                <div className="roleplay-teacher-row">
                  <RoleplaySprite language={language} speaking={tutorSpeaking} mood="neutral" />
                  <div className="bubble teacher">
                    <div className="target-text" lang={language}>{tutorSample.target}</div>
                    {tutorSample.english && <div className="small muted">{tutorSample.english}</div>}
                  </div>
                </div>
              </div>

              <div className="row">
                <button
                  type="button"
                  className="primary"
                  onClick={demoRunning ? stopPlayback : playDemo}
                  disabled={!speechSupported || (!demoRunning && sampleRunning)}
                >
                  {demoRunning ? '■ Stop demo' : '▶ Play demo turn'}
                </button>
                <span className="muted small">Demo only — appearance, voice, and transcript are not saved.</span>
              </div>
              {!speechSupported && (
                <p className="muted small">Speech playback is not available in this browser, so the timed demo cannot play.</p>
              )}
              <p className="muted small">The tutor uses your saved tutor voice and speed. Movement respects your reduced-motion setting; a static “Speaking” state remains visible.</p>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
