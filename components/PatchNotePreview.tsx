'use client';

import { languageDefinition, languageLocale, languageName } from '@/lib/languages';
import type { PatchNotePreviewId } from '@/lib/patch-notes';
import { DEFAULT_SPEECH_RATE, formatSpeechRate, MAX_SPEECH_RATE, MIN_SPEECH_RATE, SPEECH_RATE_STEP } from '@/lib/speech-rate';
import { useTargetLanguage } from '@/lib/use-target-language';
import { DEFAULT_LEARNER_APPEARANCE, effectiveLearnerArtAppearance } from '@/lib/user-sprite';
import { LearnerSprite } from './LearnerSprite';
import { RoleplaySprite } from './RoleplaySprite';
import { Waiting } from './Waiting';

function wordExample(language: ReturnType<typeof useTargetLanguage>) {
  const definition = languageDefinition(language);
  const [target, meaning] = definition.promptExamples.word.split('=').map((part) => part.trim());
  return {
    target: target || definition.greeting,
    meaning: meaning || 'Hello',
    locale: languageLocale(language),
    name: definition.name,
  };
}

function sentenceExample(language: ReturnType<typeof useTargetLanguage>) {
  const definition = languageDefinition(language);
  const [target, ...english] = (definition.promptExamples.longSentence ?? definition.promptExamples.sentence).split('=');
  return {
    target: target.trim() || definition.greeting,
    english: english.join('=').trim() || 'Example sentence',
  };
}

export function PatchNotePreview({ preview }: { preview: PatchNotePreviewId }) {
  const language = useTargetLanguage();
  const word = wordExample(language);

  if (preview === 'practice-set') {
    return (
      <div className="patch-notes-preview">
        <span className="patch-notes-preview-label">Preview · Practice set</span>
        <div className="patch-preview-frame" aria-hidden="true">
          <ul className="word-list">
            <li className="word-row selected">
              <label className="practice-check">
                <input type="checkbox" defaultChecked tabIndex={-1} />
                <span className="word-emoji">🍚</span>
              </label>
              <div className="word-body">
                <div className="word-top">
                  <strong className="target-text" lang={word.locale}>{word.target}</strong>
                  <span className="muted small">{word.meaning}</span>
                  <span className="stage solid">Learned</span>
                </div>
              </div>
            </li>
            <li className="word-row">
              <div className="word-emoji">💬</div>
              <div className="word-body">
                <div className="word-top">
                  <strong className="target-text" lang={word.locale}>{languageDefinition(language).greeting}</strong>
                  <span className="muted small">Hello</span>
                  <span className="stage learning">Next up</span>
                </div>
              </div>
              <button type="button" className="icon-btn" tabIndex={-1}>🔊</button>
            </li>
          </ul>
          <div className="practice-picker">
            <span className="muted small">1/6 selected</span>
            <button type="button" className="primary" tabIndex={-1}>Practice selected (1)</button>
          </div>
        </div>
      </div>
    );
  }

  if (preview === 'challenge-mode') {
    return (
      <div className="patch-notes-preview">
        <span className="patch-notes-preview-label">Preview · Home preference</span>
        <div className="patch-preview-frame" aria-hidden="true">
          <div className="home-preferences">
            <label className="switch-row">
              <input type="checkbox" defaultChecked tabIndex={-1} />
              <span>
                <strong>Challenge mode</strong>
                <span className="muted small"> Hide hints and picture clues; make reviews typing-only.</span>
              </span>
            </label>
          </div>
        </div>
      </div>
    );
  }

  if (preview === 'speech-playback') {
    return (
      <div className="patch-notes-preview">
        <span className="patch-notes-preview-label">Preview · Phrase playback</span>
        <div className="patch-preview-frame" aria-hidden="true">
          <ul className="word-list">
            <li className="word-row">
              <div className="word-emoji">🗣️</div>
              <div className="word-body">
                <div className="word-top">
                  <strong className="target-text" lang={word.locale}>{word.target}</strong>
                  <span className="muted small">{word.meaning}</span>
                </div>
                <div className="muted small">Browser voice playback</div>
              </div>
              <button type="button" className="icon-btn" tabIndex={-1}>🔊</button>
            </li>
          </ul>
        </div>
      </div>
    );
  }

  if (preview === 'voice-picker') {
    return (
      <div className="patch-notes-preview">
        <span className="patch-notes-preview-label">Preview · Voice picker</span>
        <div className="patch-preview-toolbar" aria-hidden="true">
          <button type="button" className="icon-btn" tabIndex={-1}>✨ AI</button>
          <button type="button" className="icon-btn" tabIndex={-1}>🔊</button>
        </div>
        <div className="voice-options patch-preview-options" aria-hidden="true">
          <button type="button" className="voice-option selected" tabIndex={-1}>
            <span>Automatic ({languageName(language)})</span>
          </button>
          <button type="button" className="voice-option" tabIndex={-1}>
            <span>Installed voice · Female (default)</span>
            <small className="muted">{word.locale}</small>
          </button>
        </div>
      </div>
    );
  }

  if (preview === 'speech-speed') {
    return (
      <div className="patch-notes-preview">
        <span className="patch-notes-preview-label">Preview · Playback speed</span>
        <div className="patch-preview-frame" aria-hidden="true">
          <div className="voice-speed">
            <div className="voice-speed-head">
              <span>Speed</span>
              <output>{formatSpeechRate(DEFAULT_SPEECH_RATE)}</output>
            </div>
            <input
              type="range"
              min={MIN_SPEECH_RATE}
              max={MAX_SPEECH_RATE}
              step={SPEECH_RATE_STEP}
              defaultValue={DEFAULT_SPEECH_RATE}
              tabIndex={-1}
            />
            <div className="voice-speed-scale muted small">
              <span>Slower</span>
              <span>Faster</span>
            </div>
            <p className="muted small">Hear {languageName(language)} at your chosen speed.</p>
          </div>
        </div>
      </div>
    );
  }

  if (preview === 'next-pathways') {
    const sentence = sentenceExample(language);
    const examples = [
      { emoji: '👋', title: 'Open a conversation', target: languageDefinition(language).greeting, english: 'Hello', goal: 'Start with a natural greeting.' },
      { emoji: '💡', title: 'Add a useful detail', target: word.target, english: word.meaning, goal: 'Use a new word in a short exchange.' },
      { emoji: '💬', title: 'Say a little more', target: sentence.target, english: sentence.english, goal: 'Build toward a fuller everyday sentence.' },
    ];
    return (
      <div className="patch-notes-preview">
        <span className="patch-notes-preview-label">Preview · Next pathway</span>
        <div className="patch-preview-frame">
          <article className="pathway-card accent-1">
            <span className="pathway-theme"><span aria-hidden="true">🗺️</span> Everyday conversation</span>
            <div>
              <h3>More to say, step by step</h3>
              <p className="pathway-summary">A new route shaped around what you already know.</p>
            </div>
            <div className="pathway-track" aria-label="Example pathway units">
              {['Getting around', 'Making plans', 'Daily life', 'Longer chats'].map((title, index) => (
                <div className="pathway-stop" key={title}>
                  <span className="pathway-stop-icon" aria-hidden="true">{['📍', '🗓️', '☀️', '💬'][index]}</span>
                  <div className="pathway-stop-body"><strong>{title}</strong><small>4 lessons</small></div>
                </div>
              ))}
            </div>
            <div className="pathway-examples">
              <span className="pathway-section-label">A few lesson previews</span>
              {examples.map((example) => (
                <div className="pathway-example" key={example.title}>
                  <span className="pathway-example-emoji" aria-hidden="true">{example.emoji}</span>
                  <div className="pathway-example-body">
                    <strong>{example.title}</strong>
                    <span className="target-text" lang={word.locale}>{example.target}</span>
                    <small>{example.english}</small>
                    <small className="muted">{example.goal}</small>
                  </div>
                </div>
              ))}
            </div>
            <button className="primary" type="button" disabled><Waiting label="Preparing your 16 lessons…" /></button>
          </article>
        </div>
      </div>
    );
  }

  if (preview === 'patch-notes-preview') {
    return (
      <div className="patch-notes-preview">
        <span className="patch-notes-preview-label">Preview · Patch note preview</span>
        <div className="patch-preview-frame" aria-hidden="true">
          <div className="patch-preview-note">
            <div className="patch-notes-heading">
              <span className="pill">Example</span>
              <strong>What's new</strong>
            </div>
            <p className="muted small">Visual changes can include a preview.</p>
            <div className="patch-notes-preview">
              <span className="patch-notes-preview-label">Preview</span>
              <div className="patch-preview-toolbar">
                <button type="button" className="icon-btn" tabIndex={-1}>✨ AI</button>
                <button type="button" className="icon-btn" tabIndex={-1}>🔊</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (preview === 'app-icon-buttons') {
    return (
      <div className="patch-notes-preview">
        <span className="patch-notes-preview-label">Preview · Icon and buttons</span>
        <div className="patch-preview-frame" aria-hidden="true">
          <div className="patch-preview-toolbar">
            <img src="/icon.svg" alt="" width={28} height={28} className="patch-preview-icon" />
            <button type="button" className="icon-btn" tabIndex={-1}>🔔</button>
            <button type="button" className="icon-btn" tabIndex={-1}>☀️</button>
            <button type="button" className="ghost" tabIndex={-1}>Back to app</button>
          </div>
        </div>
      </div>
    );
  }

  if (preview === 'roleplay-sprite') {
    return (
      <div className="patch-notes-preview">
        <span className="patch-notes-preview-label">Preview · Roleplay reply</span>
        <div className="patch-preview-frame">
          <div className="chat roleplay-preview-chat" aria-hidden="true">
            <div className="bubble learner target-text" lang={word.locale}>{word.target}</div>
            <div className="roleplay-teacher-row">
              <RoleplaySprite language={language} speaking />
              <div className="bubble teacher">
                <span className="target-text" lang={word.locale}>{languageDefinition(language).greeting}</span>
                <span className="small muted">{word.meaning}</span>
                <button type="button" className="icon-btn" tabIndex={-1}>🔊</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (preview === 'checkpoints') {
    return (
      <div className="patch-notes-preview">
        <span className="patch-notes-preview-label">Preview · Checkpoints</span>
        <div className="patch-preview-frame" aria-hidden="true">
          <div className="patch-preview-toolbar">
            <button type="button" className="icon-btn" tabIndex={-1}>🎯</button>
          </div>
          <div className="panel home-hero checkpoint-callout">
            <div className="home-eyebrow">
              <span>Checkpoint</span>
              <span className="pill">10 questions</span>
            </div>
            <div className="home-focus">
              <div className="home-focus-icon">🎯</div>
              <div>
                <h2>Checkpoint ready</h2>
                <p className="muted small">Type 10 saved words or phrases from memory.</p>
              </div>
            </div>
            <div className="home-start-row">
              <button className="primary" type="button" disabled>Start checkpoint</button>
              <button className="ghost" type="button" disabled>Skip for now</button>
            </div>
          </div>
          <div className="panel checkpoint-question">
            <div className="panel-head">
              <h2>Checkpoint</h2>
              <span className="pill">Question 1 of 10</span>
            </div>
            <div className="drill">
              <p className="prompt">Write the {word.name} for &quot;{word.meaning}&quot;.</p>
              <div className="row">
                <input className="grow" placeholder={`Type in ${word.name}`} disabled tabIndex={-1} />
                <button className="primary" type="button" disabled>Check</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (preview === 'translation-drills') {
    const sentence = sentenceExample(language);
    const locale = languageLocale(language);
    return (
      <div className="patch-notes-preview">
        <span className="patch-notes-preview-label">Preview · Translate &amp; listen</span>
        <div className="patch-preview-frame" aria-hidden="true">
          <div className="panel">
            <div className="drill">
              <p className="prompt">Translate the sentence into English.</p>
              <div className="sentence-card">
                <div className="target-big" lang={locale}>{sentence.target}</div>
              </div>
              <div className="row">
                <input className="grow" placeholder="Type in English" disabled tabIndex={-1} />
                <button className="primary" type="button" disabled>Check</button>
              </div>
            </div>
          </div>
          <div className="panel">
            <div className="drill">
              <p className="prompt">Listen and type the English meaning.</p>
              <div className="listen-card">
                <div className="row listen-actions">
                  <button className="primary listen-play" type="button" disabled tabIndex={-1}>🔊 Play again</button>
                  <button className="ghost" type="button" disabled tabIndex={-1}>Show subtitles</button>
                </div>
              </div>
              <div className="row">
                <input className="grow" placeholder="Type in English" disabled tabIndex={-1} />
                <button className="primary" type="button" disabled>Check</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (preview === 'settings-menu') {
    return (
      <div className="patch-notes-preview">
        <span className="patch-notes-preview-label">Preview · Toolbar &amp; settings</span>
        <div className="patch-preview-frame patch-preview-settings" aria-hidden="true">
          <div className="patch-preview-toolbar">
            <button type="button" className="icon-btn" tabIndex={-1}>✨</button>
            <button type="button" className="icon-btn" tabIndex={-1}>⚙️</button>
          </div>
          <div className="settings-modal-body">
            <div className="settings-tabs" role="presentation">
              <button type="button" className="settings-tab" tabIndex={-1}>
                <span className="settings-tab-icon">🔊</span>
                <span>Voice</span>
              </button>
              <button type="button" className="settings-tab" tabIndex={-1}>
                <span className="settings-tab-icon">🎯</span>
                <span>Checkpoints</span>
              </button>
              <button type="button" className="settings-tab" aria-selected="true" tabIndex={-1}>
                <span className="settings-tab-icon">🎨</span>
                <span>Appearance</span>
              </button>
            </div>
            <div className="settings-panel">
              <div className="settings-pref-list">
                <label className="switch-row">
                  <input type="checkbox" defaultChecked tabIndex={-1} />
                  <span>
                    <strong>Dark mode</strong>
                    <span className="muted small"> Use the darker palette for lessons and menus.</span>
                  </span>
                </label>
                <label className="switch-row">
                  <input type="checkbox" defaultChecked tabIndex={-1} />
                  <span>
                    <strong>Sound effects</strong>
                    <span className="muted small"> Play chimes and effects during lessons.</span>
                  </span>
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (preview === 'learner-sprite') {
    const learnerAppearance = effectiveLearnerArtAppearance(DEFAULT_LEARNER_APPEARANCE, language, 80);
    const greeting = languageDefinition(language).greeting;
    return (
      <div className="patch-notes-preview">
        <span className="patch-notes-preview-label">Preview · Learner sprite in roleplay</span>
        <div className="patch-preview-frame" aria-hidden="true">
          <div className="chat roleplay-preview-chat">
            <div className="roleplay-learner-row">
              <div className="bubble learner">
                <span className="target-text" lang={word.locale}>{greeting}</span>
                <button type="button" className="icon-btn" tabIndex={-1}>🔊</button>
              </div>
              <LearnerSprite appearance={learnerAppearance} speaking={false} />
            </div>
            <div className="roleplay-teacher-row">
              <RoleplaySprite language={language} speaking={false} mood="happy" />
              <div className="bubble teacher">
                <span className="target-text" lang={word.locale}>{word.target}</span>
                <span className="small muted">{word.meaning}</span>
                <button type="button" className="icon-btn" tabIndex={-1}>🔊</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (preview === 'roleplay-moods') {
    return (
      <div className="patch-notes-preview">
        <span className="patch-notes-preview-label">Preview · Roleplay mood</span>
        <div className="patch-preview-frame">
          <div className="chat roleplay-preview-chat" aria-hidden="true">
            <div className="bubble learner target-text" lang={word.locale}>{word.target}</div>
            <div className="roleplay-teacher-row">
              <RoleplaySprite language={language} speaking={false} mood="happy" />
              <div className="bubble teacher">
                <span className="target-text" lang={word.locale}>{languageDefinition(language).greeting}</span>
                <span className="small muted">{word.meaning}</span>
                <button type="button" className="icon-btn" tabIndex={-1}>🔊</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
