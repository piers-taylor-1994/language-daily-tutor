'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckpointSettingsContent } from '@/components/CheckpointPicker';
import { Controls } from '@/components/Controls';
import { DrillView } from '@/components/DrillView';
import { SpeakButton } from '@/components/Speak';
import { DEFAULT_CHECKPOINT_EVERY } from '@/lib/checkpoint';
import { languageDefinition } from '@/lib/languages';
import { useSavedSpeechSettings } from '@/lib/use-saved-speech';
import { useTargetLanguage } from '@/lib/use-target-language';
import type { CheckpointDrill, Phrase } from '@/lib/types';

function parseExample(value: string | undefined, fallbackTarget: string, fallbackEnglish: string): Phrase {
  const [target, ...english] = (value ?? '').split('=');
  return {
    target: target.trim() || fallbackTarget,
    english: english.join('=').trim() || fallbackEnglish,
  };
}

function samplePhrases(language: ReturnType<typeof useTargetLanguage>): Phrase[] {
  const definition = languageDefinition(language);
  const candidates: Phrase[] = [
    parseExample(definition.promptExamples.word, definition.greeting, 'Example word'),
    parseExample(definition.promptExamples.sentence, definition.greeting, 'Example sentence'),
    parseExample(definition.promptExamples.longSentence ?? definition.promptExamples.sentence, definition.greeting, 'Example phrase'),
    { target: definition.greeting, english: 'Hello' },
  ];
  const seen = new Set<string>();
  return candidates.filter((phrase) => {
    if (!phrase.target || seen.has(phrase.target)) return false;
    seen.add(phrase.target);
    return true;
  });
}

export default function CheckpointPreviewPage() {
  const router = useRouter();
  useSavedSpeechSettings();
  const language = useTargetLanguage();
  const definition = languageDefinition(language);
  const samples = samplePhrases(language);
  const first = samples[0] ?? { target: definition.greeting, english: 'Hello' };
  const second = samples[1] ?? first;
  const missed = [first, second];
  const [interval, setInterval] = useState(DEFAULT_CHECKPOINT_EVERY);
  const [skipOpen, setSkipOpen] = useState(false);
  const [previewGuess, setPreviewGuess] = useState('');
  const sampleDrill: CheckpointDrill = {
    kind: 'typeStrict',
    emoji: '',
    romanization: '',
    prompt: `Write the ${definition.name} for "${first.english}".`,
    hint: '',
    choices: [],
    answer: first.target,
    alternatives: [],
    explanation: `${first.target} = ${first.english}`,
    wordTarget: first.target,
    phase: 'baseline',
  };
  const status = interval === DEFAULT_CHECKPOINT_EVERY
    ? 'Next checkpoint after 3 more lessons.'
    : `Next checkpoint after ${interval} more lesson${interval === 1 ? '' : 's'}.`;

  return (
    <main className="wrap checkpoint-preview">
      <header className="top">
        <div>
          <p className="sprite-eyebrow">Checkpoints preview</p>
          <h1>Quick hard-recall checks</h1>
          <p className="muted small">
            Preview the frequency setting, Home reminder, typed questions, and catch-up results in {definition.name}. Nothing here changes your progress.
          </p>
        </div>
        <div className="top-actions">
          <Controls />
          <button type="button" className="ghost" onClick={() => router.push('/')}>Back to app</button>
        </div>
      </header>

      <div className="checkpoint-preview-grid">
        <section className="checkpoint-preview-section">
          <h2>Frequency setting</h2>
          <p className="muted small">The 🎯 toolbar button opens this setting beside Voice.</p>
          <div className="panel">
            <CheckpointSettingsContent
              interval={interval}
              statusText={status}
              onChange={setInterval}
              inputId="preview-checkpoint-every"
            />
            <div className="patch-preview-toolbar" aria-hidden="true">
              <button type="button" className="icon-btn" tabIndex={-1}>✨</button>
              <button type="button" className="icon-btn" tabIndex={-1}>🔊</button>
              <button type="button" className="icon-btn" tabIndex={-1}>🎯</button>
              <button type="button" className="icon-btn" tabIndex={-1}>🔔</button>
            </div>
          </div>
        </section>

        <section className="checkpoint-preview-section">
          <h2>Home reminder</h2>
          <p className="muted small">When a checkpoint is due and there are at least 10 distinct saved items, it takes the place of the usual today&apos;s practice section. Skipping restores that section after the chosen delay.</p>
          <div className="panel home-hero checkpoint-callout">
            <div className="home-eyebrow">
              <span>Checkpoint</span>
              <span className="pill">10 questions</span>
            </div>
            <div className="home-focus">
              <div className="home-focus-icon" aria-hidden="true">🎯</div>
              <div>
                <h2>Checkpoint ready</h2>
                <p className="muted">
                  Type 10 saved words or phrases from memory. Up to 4 related follow-ups may be added if something looks shaky. Answers are revealed at the end.
                </p>
              </div>
            </div>
            <div className="home-start-row">
              <button className="primary big" type="button">Start checkpoint</button>
              <button className="ghost" type="button" onClick={() => setSkipOpen((open) => !open)} aria-expanded={skipOpen}>Skip for now</button>
            </div>
            {skipOpen && (
              <div className="checkpoint-snooze" role="group" aria-label="Remind me again">
                <span className="muted small">Remind me again:</span>
                <button className="ghost" type="button">Tomorrow</button>
                <button className="ghost" type="button">In 3 days</button>
                <button className="ghost" type="button">In a week</button>
              </div>
            )}
          </div>
        </section>

        <section className="checkpoint-preview-section">
          <h2>Hard recall question</h2>
          <p className="muted small">Every question requires typing the target-language answer from English. No hints or choices.</p>
          <div className="panel checkpoint-question">
            <div className="panel-head">
              <h2>Checkpoint</h2>
              <span className="pill">Question 1 of 10</span>
            </div>
            <div className="bar"><span style={{ width: '0%' }} /></div>
            <p className="muted small">Type each answer from memory. Answers are revealed at the end.</p>
            <DrillView
              drill={sampleDrill}
              kind="typeStrict"
              strict
              locked={false}
              checking={false}
              language={language}
              onSubmit={(guess) => setPreviewGuess(guess)}
            />
            {previewGuess && <p className="muted small">Preview only — answers are revealed after the checkpoint.</p>}
          </div>
        </section>

        <section className="checkpoint-preview-section">
          <h2>Score &amp; catch-up</h2>
          <p className="muted small">Baseline and related follow-ups are scored separately. Catch-up uses the existing phrase drills.</p>
          <div className="panel checkpoint-results">
            <div className="panel-head">
              <div>
                <h2>Checkpoint complete!</h2>
                <p className="muted small">Hard recall from your saved words and phrases.</p>
              </div>
            </div>
            <div className="stars">★★<span className="off">★</span></div>
            <div className="checkpoint-score">
              <span className="muted small">Baseline score</span>
              <strong>6/10</strong>
              <span className="muted">60%</span>
            </div>
            <p className="checkpoint-followup-score">Related follow-ups: <strong>1/2</strong> correct</p>
            <div className="checkpoint-weak">
              <h3>Possible weak batches</h3>
              <p className="muted small">More than one miss came from the same lesson batch.</p>
              <ul className="word-list">
                <li className="word-row">
                  <div className="word-emoji" aria-hidden="true">🧩</div>
                  <div className="word-body">
                    <div className="word-top">
                      <strong>Everyday phrases</strong>
                      <span className="stage relearn">2 missed</span>
                    </div>
                    <div className="muted small">2 of 3 checked answers missed</div>
                  </div>
                </li>
              </ul>
            </div>
            <div className="checkpoint-review">
              <h3>Worth another look</h3>
              <ul className="word-list">
                {missed.map((word) => (
                  <li key={word.target} className="word-row">
                    <div className="word-emoji">{word.emoji || '✨'}</div>
                    <div className="word-body">
                      <div className="word-top">
                        <strong className="target-text" lang={language}>{word.target}</strong>
                        <span className="muted small">{word.english}</span>
                      </div>
                    </div>
                    <SpeakButton text={word.target} language={language} />
                  </li>
                ))}
              </ul>
            </div>
            <div className="row">
              <button className="primary big" type="button" disabled>Practice missed items ({missed.length})</button>
              <button className="ghost" type="button" disabled>Done</button>
            </div>
            <p className="muted small">Catch-up practice is XP-free and does not change your review schedule.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
