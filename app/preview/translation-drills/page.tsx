'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SettingsMenu } from '@/components/SettingsMenu';
import { DrillView } from '@/components/DrillView';
import { languageDefinition } from '@/lib/languages';
import { useSavedSpeechSettings } from '@/lib/use-saved-speech';
import { useTargetLanguage } from '@/lib/use-target-language';
import type { Drill } from '@/lib/types';

function parseExample(value: string | undefined, fallbackTarget: string, fallbackEnglish: string): { target: string; english: string } {
  const [target, ...english] = (value ?? '').split('=');
  return {
    target: target.trim() || fallbackTarget,
    english: english.join('=').trim() || fallbackEnglish,
  };
}

export default function TranslationDrillsPreviewPage() {
  const router = useRouter();
  const speechReady = useSavedSpeechSettings();
  const language = useTargetLanguage();
  const definition = languageDefinition(language);
  const first = parseExample(definition.promptExamples.sentence, definition.greeting, 'Example sentence');
  const second = parseExample(
    definition.promptExamples.longSentence ?? `${definition.greeting} = Hello`,
    definition.greeting,
    'Example sentence',
  );
  const [translateGuess, setTranslateGuess] = useState('');
  const [listenGuess, setListenGuess] = useState('');

  const translateDrill: Drill = {
    kind: 'translate',
    emoji: '',
    romanization: '',
    prompt: 'Translate the sentence into English.',
    hint: '',
    choices: [],
    answer: first.english,
    alternatives: [],
    explanation: `${first.target} = ${first.english}`,
    sentence: first.target,
  };
  const listenDrill: Drill = {
    kind: 'listen',
    emoji: '',
    romanization: '',
    prompt: 'Listen and type the English meaning.',
    hint: '',
    choices: [],
    answer: second.english,
    alternatives: [],
    explanation: `${second.target} = ${second.english}`,
    sentence: second.target,
  };

  return (
    <main className="wrap checkpoint-preview">
      <header className="top">
        <div>
          <p className="sprite-eyebrow">Translation drills preview</p>
          <h1>Read, listen, and translate</h1>
          <p className="muted small">
            Preview the two new lesson levels in {definition.name}: type the English meaning of a sentence you read, then listen to a sentence without subtitles and translate what you hear. Nothing here changes your progress.
          </p>
        </div>
        <div className="top-actions">
          <SettingsMenu />
          <button type="button" className="ghost" onClick={() => router.push('/')}>Back to app</button>
        </div>
      </header>

      {!speechReady && <p className="muted small">Loading your saved voice settings…</p>}
      <div className="checkpoint-preview-grid">
        <section className="checkpoint-preview-section">
          <h2>Read and translate</h2>
          <p className="muted small">The lesson’s new word or phrase appears in a short sentence. Type its English meaning.</p>
          <div className="panel">
            {speechReady && (
              <DrillView
                drill={translateDrill}
                kind="translate"
                strict={false}
                locked={false}
                checking={false}
                language={language}
                onSubmit={setTranslateGuess}
              />
            )}
            {translateGuess && <p className="muted small">Preview only — the real lesson checks your answer with the tutor.</p>}
          </div>
        </section>

        <section className="checkpoint-preview-section">
          <h2>Listen and translate</h2>
          <p className="muted small">The sentence plays aloud with no subtitles. Replay it as often as you need, or show the subtitles if you are stuck.</p>
          <div className="panel">
            {speechReady && (
              <DrillView
                drill={listenDrill}
                kind="listen"
                strict={false}
                locked={false}
                checking={false}
                language={language}
                onSubmit={setListenGuess}
              />
            )}
            {listenGuess && <p className="muted small">Preview only — the real lesson checks your answer with the tutor.</p>}
          </div>
        </section>
      </div>
    </main>
  );
}
