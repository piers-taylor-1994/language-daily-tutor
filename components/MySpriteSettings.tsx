'use client';

import { useEffect, useRef, useState } from 'react';
import { api, post } from '@/lib/api';
import { levelOf } from '@/lib/game';
import { languageDefinition } from '@/lib/languages';
import { availableSpeechVoices, speakLanguage, type SpeechVoiceOption } from '@/lib/speech';
import { DEFAULT_SPEECH_RATE, formatSpeechRate, MAX_SPEECH_RATE, MIN_SPEECH_RATE, normalizeSpeechRate, SPEECH_RATE_STEP } from '@/lib/speech-rate';
import type { Progress, Settings } from '@/lib/types';
import {
  DEFAULT_LEARNER_APPEARANCE,
  effectiveLearnerArtAppearance,
  headwearArtFor,
  headwearUsesAccent,
  isDefaultLearnerAppearance,
  isHeadwearUnlocked,
  LEARNER_ACCENT_OPTIONS,
  LEARNER_EAR_PIERCING_OPTIONS,
  LEARNER_EAR_SIZE_OPTIONS,
  LEARNER_EYEBROW_OPTIONS,
  LEARNER_EYES_OPTIONS,
  LEARNER_EYEWEAR_OPTIONS,
  LEARNER_EXPRESSION_OPTIONS,
  LEARNER_HAIR_COLOR_OPTIONS,
  LEARNER_HAIR_OPTIONS,
  LEARNER_NOSE_OPTIONS,
  LEARNER_SKIN_OPTIONS,
  learnerAppearanceSummary,
  productionHeadwearOptions,
  type LearnerHeadwearId,
  type LearnerSpriteAppearance,
  type LearnerSpriteArtAppearance,
} from '@/lib/user-sprite';
import { LearnerSprite } from './LearnerSprite';
import { RoleplaySprite } from './RoleplaySprite';

const TUTOR_REPLY_PAUSE_MS = 1000;

type SpriteSample = { target: string; english: string };

function parseMappingSample(value: string | undefined, fallback: SpriteSample): SpriteSample {
  const [target, ...english] = (value ?? '').split('=');
  return {
    target: target.trim() || fallback.target,
    english: english.join('=').trim() || fallback.english,
  };
}

type Props = {
  progress: Progress;
  onProgressChange: (progress: Progress) => void;
  appearance?: LearnerSpriteAppearance | null;
  onAppearanceChange?: (appearance: LearnerSpriteAppearance) => void;
};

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
  previewAppearance: (id: T) => LearnerSpriteArtAppearance;
  onChange: (id: T) => void;
  lockedLabel?: (id: T) => string | null;
  className?: string;
}) {
  const titleId = `settings-learner-option-${title.toLowerCase().replaceAll(' ', '-')}`;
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
              <LearnerSprite appearance={previewAppearance(option.id)} speaking={false} />
              <span className="learner-visual-option-label">
                <span className="learner-visual-option-name">{option.label}</span>
                {lockText && <small className="learner-option-lock">🔒 {lockText}</small>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MySpriteSettings({ progress, onProgressChange, appearance: sharedAppearance, onAppearanceChange }: Props) {
  const language = progress.settings.targetLanguage;
  const definition = languageDefinition(language);
  const level = levelOf(progress.xp);

  const [appearance, setAppearance] = useState<LearnerSpriteAppearance>(sharedAppearance ?? DEFAULT_LEARNER_APPEARANCE);
  const appearanceRef = useRef(appearance);
  const savedAppearanceRef = useRef(appearance);
  const appearanceRequestRef = useRef(0);
  const [appearanceLoading, setAppearanceLoading] = useState(!sharedAppearance);
  const [appearanceSaving, setAppearanceSaving] = useState(false);
  const [appearanceError, setAppearanceError] = useState('');

  useEffect(() => {
    if (sharedAppearance) {
      appearanceRef.current = sharedAppearance;
      savedAppearanceRef.current = sharedAppearance;
      setAppearance(sharedAppearance);
      setAppearanceLoading(false);
      return;
    }
    let active = true;
    api<LearnerSpriteAppearance>('/api/user-sprite')
      .then((saved) => {
        if (!active) return;
        appearanceRef.current = saved;
        savedAppearanceRef.current = saved;
        setAppearance(saved);
        onAppearanceChange?.(saved);
      })
      .catch((e) => {
        if (active) setAppearanceError((e as Error).message);
      })
      .finally(() => {
        if (active) setAppearanceLoading(false);
      });
    return () => {
      active = false;
    };
    // Load once; later updates come from this editor's own saves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveAppearance(next: LearnerSpriteAppearance) {
    appearanceRef.current = next;
    setAppearance(next);
    setAppearanceError('');
    setAppearanceSaving(true);
    const requestId = ++appearanceRequestRef.current;
    try {
      const saved = await post<LearnerSpriteAppearance>('/api/user-sprite', { appearance: next });
      if (appearanceRequestRef.current !== requestId) return;
      appearanceRef.current = saved;
      savedAppearanceRef.current = saved;
      setAppearance(saved);
      onAppearanceChange?.(saved);
    } catch (e) {
      if (appearanceRequestRef.current !== requestId) return;
      appearanceRef.current = savedAppearanceRef.current;
      setAppearance(savedAppearanceRef.current);
      setAppearanceError((e as Error).message);
    } finally {
      if (appearanceRequestRef.current === requestId) setAppearanceSaving(false);
    }
  }

  function updateAppearance<K extends keyof LearnerSpriteAppearance>(key: K, value: LearnerSpriteAppearance[K]) {
    void saveAppearance({ ...appearanceRef.current, [key]: value });
  }

  const headwearOptions = productionHeadwearOptions(language);
  const effectiveAppearance = effectiveLearnerArtAppearance(appearance, language, level);
  const artAppearance = (overrides: Partial<LearnerSpriteAppearance> = {}): LearnerSpriteArtAppearance => {
    const merged = { ...appearance, ...overrides };
    const headwear = headwearArtFor(merged.headwear, language) ?? 'none';
    return { ...merged, headwear };
  };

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

  const [sample, setSample] = useState(shortSample.target);
  const [sampleEnglish, setSampleEnglish] = useState(shortSample.english);
  useEffect(() => {
    setSample(shortSample.target);
    setSampleEnglish(shortSample.english);
  }, [shortSample.target, shortSample.english]);

  const [voices, setVoices] = useState<SpeechVoiceOption[]>([]);
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [draftRate, setDraftRate] = useState<number | null>(null);
  const [speechError, setSpeechError] = useState('');
  const [speechStatus, setSpeechStatus] = useState('');
  const [settingsError, setSettingsError] = useState('');
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [samplePlaying, setSamplePlaying] = useState(false);
  const [demoPlaying, setDemoPlaying] = useState<'learner' | 'tutor' | 'pause' | null>(null);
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

  function clearPauseTimer() {
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
  }

  function stopPreviewPlayback() {
    playbackTokenRef.current += 1;
    clearPauseTimer();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSamplePlaying(false);
    setDemoPlaying(null);
    setSpeechStatus('');
  }

  useEffect(() => () => {
    playbackTokenRef.current += 1;
    if (pauseTimerRef.current !== null) window.clearTimeout(pauseTimerRef.current);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const savedVoice = progress.settings.learnerSpeechVoice ?? '';
  const selectedVoice = voices.some((voice) => voice.value === savedVoice) ? savedVoice : '';
  const selectedVoiceLabel = voices.find((voice) => voice.value === selectedVoice)?.label
    ?? `Automatic (${definition.name})`;
  const savedRate = normalizeSpeechRate(progress.settings.learnerSpeechRate);
  const rate = draftRate ?? savedRate;
  const learnerSpeechEnabled = progress.settings.learnerSpeechEnabled !== false;

  async function saveLearnerSettings(patch: Partial<Pick<Settings, 'learnerSpeechEnabled' | 'learnerSpeechVoice' | 'learnerSpeechRate'>>): Promise<boolean> {
    setSettingsError('');
    setSettingsSaving(true);
    try {
      const settings: Settings = { ...progress.settings, ...patch };
      onProgressChange(await post<Progress>('/api/progress', { action: 'settings', settings }));
      return true;
    } catch (e) {
      setSettingsError((e as Error).message);
      return false;
    } finally {
      setSettingsSaving(false);
    }
  }

  function beginPreviewPlayback(): number {
    playbackTokenRef.current += 1;
    const token = playbackTokenRef.current;
    clearPauseTimer();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const synthesis = window.speechSynthesis;
      if (synthesis.speaking || synthesis.pending) synthesis.cancel();
    }
    setSpeechError('');
    setSpeechStatus('');
    return token;
  }

  function previewSample(voiceURI = selectedVoice, rateValue = rate) {
    if (!speechSupported) return;
    const text = sample.trim() || definition.greeting;
    const token = beginPreviewPlayback();
    setDemoPlaying(null);
    setSamplePlaying(true);
    speakLanguage(text, language, (message) => {
      if (playbackTokenRef.current === token) setSpeechError(message);
    }, (message) => {
      if (playbackTokenRef.current === token) setSpeechStatus(message);
    }, {
      onStart: () => {
        if (playbackTokenRef.current === token) setSamplePlaying(true);
      },
      onEnd: () => {
        if (playbackTokenRef.current === token) setSamplePlaying(false);
      },
    }, { voiceURI, rate: rateValue });
  }

  function playDemo() {
    if (!speechSupported) return;
    const token = beginPreviewPlayback();
    setSamplePlaying(false);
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
          if (playbackTokenRef.current === token) setDemoPlaying('tutor');
        },
        onEnd: () => {
          if (playbackTokenRef.current === token) setDemoPlaying(null);
        },
      });
    };
    speakLanguage(sample.trim() || definition.greeting, language, onError, onStatus, {
      onStart: () => {
        if (playbackTokenRef.current === token) setDemoPlaying('learner');
      },
      onEnd: () => {
        if (playbackTokenRef.current !== token) return;
        setDemoPlaying('pause');
        clearPauseTimer();
        pauseTimerRef.current = window.setTimeout(() => {
          pauseTimerRef.current = null;
          speakTutorReply();
        }, TUTOR_REPLY_PAUSE_MS);
      },
    }, { voiceURI: selectedVoice, rate });
  }

  async function toggleLearnerSpeech(enabled: boolean) {
    await saveLearnerSettings({ learnerSpeechEnabled: enabled });
  }

  async function chooseLearnerVoice(voiceURI: string) {
    previewSample(voiceURI, rate);
    if (voiceURI === savedVoice) return;
    await saveLearnerSettings({ learnerSpeechVoice: voiceURI });
  }

  async function commitLearnerRate(next: number) {
    const normalized = normalizeSpeechRate(next);
    setDraftRate(normalized);
    if (normalized === savedRate) {
      setDraftRate(null);
      return;
    }
    previewSample(selectedVoice, normalized);
    await saveLearnerSettings({ learnerSpeechRate: normalized });
    setDraftRate(null);
  }

  function chooseSample(next: SpriteSample) {
    if (samplePlaying || demoPlaying) stopPreviewPlayback();
    setSample(next.target);
    setSampleEnglish(next.english);
  }

  function editSample(value: string) {
    if (samplePlaying || demoPlaying) stopPreviewPlayback();
    setSample(value);
    setSampleEnglish('');
  }

  const sampleRunning = samplePlaying;
  const demoRunning = demoPlaying !== null;
  const learnerDemoText = sample.trim() || definition.greeting;
  const learnerDemoEnglish = sample.trim() ? sampleEnglish : '';
  const demoStatusText = demoPlaying === null
    ? 'Ready'
    : demoPlaying === 'learner'
      ? 'Learner speaking…'
      : demoPlaying === 'tutor'
        ? 'Tutor speaking…'
        : 'Waiting before tutor reply…';

  return (
    <>
      <div className="settings-section-head">
        <h2>My sprite</h2>
        <p className="muted small">Design how you appear in roleplay. Your look is shared across languages; voice and speed are saved for {definition.name}.</p>
      </div>

      {appearanceError && <p className="error small" role="alert">{appearanceError}</p>}
      {appearanceLoading ? (
        <p className="muted small">Loading your sprite…</p>
      ) : (
        <section className="settings-sprite-section" aria-label="Sprite appearance">
          <div className="panel-head">
            <div>
              <h3>Appearance</h3>
              <p className="muted small">Layer hair and headwear independently. Close-fitting hats tuck hair underneath; headsets and bandanas leave it visible.</p>
            </div>
            <button
              type="button"
              className="ghost"
              onClick={() => void saveAppearance(DEFAULT_LEARNER_APPEARANCE)}
              disabled={isDefaultLearnerAppearance(appearance) || appearanceSaving}
            >
              Reset to default
            </button>
          </div>

          <div className="learner-sprite-stage">
            <LearnerSprite appearance={effectiveAppearance} speaking={samplePlaying} large />
            <div className="learner-sprite-stage-copy">
              <strong className="muted small">{samplePlaying ? 'Speaking preview' : 'Live preview'}</strong>
              <p className="small">{learnerAppearanceSummary(appearance)}</p>
              <p className="muted small">Level {level}. Hats unlock every 10 levels; your language&apos;s traditional hat unlocks at level 80.</p>
            </div>
          </div>

          <div className="sprite-option-groups">
            <h3 className="sprite-option-section-title">Core features</h3>
            <VisualOptionGroup
              title="Hair"
              options={LEARNER_HAIR_OPTIONS}
              value={appearance.hair}
              previewAppearance={(hair) => artAppearance({ hair })}
              onChange={(hair) => updateAppearance('hair', hair)}
            />
            <VisualOptionGroup
              title="Eyes"
              options={LEARNER_EYES_OPTIONS}
              value={appearance.eyes}
              previewAppearance={(eyes) => artAppearance({ eyes })}
              onChange={(eyes) => updateAppearance('eyes', eyes)}
            />
            <VisualOptionGroup
              title="Ear size"
              options={LEARNER_EAR_SIZE_OPTIONS}
              value={appearance.earSize}
              previewAppearance={(earSize) => artAppearance({ earSize })}
              onChange={(earSize) => updateAppearance('earSize', earSize)}
            />
            <VisualOptionGroup
              title="Eyebrows"
              options={LEARNER_EYEBROW_OPTIONS}
              value={appearance.eyebrows}
              previewAppearance={(eyebrows) => artAppearance({ eyebrows })}
              onChange={(eyebrows) => updateAppearance('eyebrows', eyebrows)}
            />
            <VisualOptionGroup
              title="Nose"
              options={LEARNER_NOSE_OPTIONS}
              value={appearance.nose}
              previewAppearance={(nose) => artAppearance({ nose })}
              onChange={(nose) => updateAppearance('nose', nose)}
            />

            <h3 className="sprite-option-section-title">Add-ons &amp; styling</h3>
            <VisualOptionGroup
              title="Headwear"
              options={headwearOptions}
              value={appearance.headwear}
              previewAppearance={(headwear: LearnerHeadwearId) => artAppearance({ headwear })}
              onChange={(headwear) => updateAppearance('headwear', headwear)}
              className="learner-headwear-group"
              lockedLabel={(id) => {
                const option = headwearOptions.find((item) => item.id === id);
                if (!option) return null;
                return isHeadwearUnlocked(id, level, language) ? null : `Unlocks at level ${option.unlockLevel}`;
              }}
            />
            {headwearUsesAccent(appearance.headwear) && (
              <VisualOptionGroup
                title="Hat colour"
                options={LEARNER_ACCENT_OPTIONS}
                value={appearance.accent}
                previewAppearance={(accent) => artAppearance({ accent })}
                onChange={(accent) => updateAppearance('accent', accent)}
              />
            )}
            <VisualOptionGroup
              title="Ear piercing"
              options={LEARNER_EAR_PIERCING_OPTIONS}
              value={appearance.earPiercing}
              previewAppearance={(earPiercing) => artAppearance({ earPiercing })}
              onChange={(earPiercing) => updateAppearance('earPiercing', earPiercing)}
            />
            <VisualOptionGroup
              title="Eyewear"
              options={LEARNER_EYEWEAR_OPTIONS}
              value={appearance.eyewear}
              previewAppearance={(eyewear) => artAppearance({ eyewear })}
              onChange={(eyewear) => updateAppearance('eyewear', eyewear)}
            />
            <VisualOptionGroup
              title="Skin tone"
              options={LEARNER_SKIN_OPTIONS}
              value={appearance.skin}
              previewAppearance={(skin) => artAppearance({ skin })}
              onChange={(skin) => updateAppearance('skin', skin)}
            />
            <VisualOptionGroup
              title="Hair color"
              options={LEARNER_HAIR_COLOR_OPTIONS}
              value={appearance.hairColor}
              previewAppearance={(hairColor) => artAppearance({ hairColor })}
              onChange={(hairColor) => updateAppearance('hairColor', hairColor)}
            />
            <VisualOptionGroup
              title="Expression"
              options={LEARNER_EXPRESSION_OPTIONS}
              value={appearance.expression}
              previewAppearance={(expression) => artAppearance({ expression })}
              onChange={(expression) => updateAppearance('expression', expression)}
            />
          </div>
        </section>
      )}

      <section className="settings-sprite-section" aria-label="Learner voice and timing">
        <div>
          <h3>Voice and timing</h3>
          <p className="muted small">Choose how your own replies sound in {definition.name}. These settings are independent from the tutor voice.</p>
        </div>

        {settingsError && <p className="error small" role="alert">{settingsError}</p>}

        <label className="switch-row">
          <input
            type="checkbox"
            checked={learnerSpeechEnabled}
            onChange={(e) => void toggleLearnerSpeech(e.target.checked)}
            disabled={settingsSaving}
          />
          <span>
            <strong>Speak my replies</strong>
            <span className="muted small"> Say your roleplay replies aloud with your learner voice.</span>
          </span>
        </label>

        {!speechSupported ? (
          <p className="muted small">Speech playback is not available in this browser.</p>
        ) : (
          <>
            <div className="voice-speed">
              <div className="voice-speed-head">
                <label htmlFor="settings-learner-speech-speed">Learner speed</label>
                <output htmlFor="settings-learner-speech-speed">{formatSpeechRate(rate)}</output>
              </div>
              <input
                id="settings-learner-speech-speed"
                type="range"
                min={MIN_SPEECH_RATE}
                max={MAX_SPEECH_RATE}
                step={SPEECH_RATE_STEP}
                value={rate}
                onChange={(e) => setDraftRate(normalizeSpeechRate(e.target.value))}
                onPointerUp={(e) => void commitLearnerRate(normalizeSpeechRate(e.currentTarget.value))}
                onKeyUp={(e) => void commitLearnerRate(normalizeSpeechRate(e.currentTarget.value))}
                onBlur={(e) => void commitLearnerRate(normalizeSpeechRate(e.currentTarget.value))}
                disabled={settingsSaving}
                aria-describedby="settings-learner-speech-speed-hint"
              />
              <div className="voice-speed-scale muted small" aria-hidden="true">
                <span>Slower</span>
                <span>Faster</span>
              </div>
              <p id="settings-learner-speech-speed-hint" className="muted small">Saved for {definition.name} and used when you speak your roleplay replies.</p>
            </div>

            <div className="voice-options settings-voice-options" role="radiogroup" aria-label="Learner voice">
              <button
                type="button"
                role="radio"
                aria-checked={selectedVoice === ''}
                className={`voice-option${selectedVoice === '' ? ' selected' : ''}`}
                onClick={() => void chooseLearnerVoice('')}
                disabled={settingsSaving || !voicesLoaded}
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
                  onClick={() => void chooseLearnerVoice(voice.value)}
                  disabled={settingsSaving || !voicesLoaded}
                >
                  <span>{voice.label}</span>
                  <small className="muted">{voice.lang}</small>
                </button>
              ))}
            </div>
            {voicesLoaded && voices.length === 0 && (
              <p className="muted small">No {definition.name} voices found in this browser.</p>
            )}
            {savedVoice && !selectedVoice && voices.length > 0 && (
              <p className="muted small">Saved voice unavailable; using automatic.</p>
            )}
          </>
        )}

        {speechStatus && <p className="muted small" role="status">{speechStatus}</p>}
        {speechError && <p className="error small" role="alert">{speechError}</p>}
      </section>
    </>
  );
}
