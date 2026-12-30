'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SettingsMenu } from '@/components/SettingsMenu';
import { languageDefinition, languageLocale, languageName } from '@/lib/languages';
import { buildRoleplaySpriteArt, ROLEPLAY_EXPRESSIONS, ROLEPLAY_MOODS } from '@/lib/roleplay-sprite';
import { useTargetLanguage } from '@/lib/use-target-language';

const EXPRESSIONS = ROLEPLAY_MOODS.map((mood) => ROLEPLAY_EXPRESSIONS[mood]);

type SpriteSample = { target: string; english: string };

function parseSample(value: string): SpriteSample {
  const [target, ...english] = value.split('=');
  return { target: target.trim(), english: english.join('=').trim() };
}

export default function SpritePage() {
  const router = useRouter();
  const language = useTargetLanguage();
  const definition = languageDefinition(language);
  const shortSample = parseSample(definition.promptExamples.sentence);
  const longSample = parseSample(definition.promptExamples.longSentence ?? definition.promptExamples.sentence);
  const examples = [
    { id: 'short', label: 'Short line', ...shortSample },
    ...(longSample.target !== shortSample.target ? [{ id: 'long', label: 'Long reply', ...longSample }] : []),
  ];
  const defaultSample = examples[examples.length - 1];
  const defaultTarget = defaultSample.target;
  const defaultEnglish = defaultSample.english;
  const [speaking, setSpeaking] = useState(false);
  const [mouthFrame, setMouthFrame] = useState(0);
  const [error, setError] = useState('');
  const [sample, setSample] = useState(defaultTarget);
  const [sampleEnglish, setSampleEnglish] = useState(defaultEnglish);

  useEffect(() => {
    setSample(defaultTarget);
    setSampleEnglish(defaultEnglish);
  }, [defaultTarget, defaultEnglish]);

  useEffect(() => {
    if (!speaking) return;
    const timer = window.setInterval(() => setMouthFrame((frame) => (frame + 1) % 3), 130);
    return () => window.clearInterval(timer);
  }, [speaking]);

  function readSample() {
    if (!('speechSynthesis' in window)) {
      setError('Speech playback is not available in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(sample);
    utterance.lang = languageLocale(language);
    const prefix = utterance.lang.toLowerCase().split('-')[0];
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((item) => item.lang.toLowerCase() === utterance.lang.toLowerCase())
      ?? voices.find((item) => item.lang.toLowerCase().startsWith(prefix));
    if (voice) utterance.voice = voice;
    utterance.rate = 0.9;
    utterance.onstart = () => { setError(''); setSpeaking(true); setMouthFrame(0); };
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => { setSpeaking(false); setError('Could not play speech. Check that a browser voice is installed for this language.'); };
    setError('');
    window.speechSynthesis.speak(utterance);
  }

  function stopSample() {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }

  return (
    <main className="wrap sprite-page">
      <header className="top">
        <div>
          <p className="sprite-eyebrow">Roleplay AI mood preview</p>
          <h1>One sprite, five moods</h1>
          <p className="muted small">Preview the happy, sad, angry, confused, and neutral expressions the roleplay AI can return, reading the same sample aloud in {languageName(language)}.</p>
        </div>
        <div className="top-actions">
          <SettingsMenu />
          <button type="button" className="ghost" onClick={() => router.push('/')}>Back to app</button>
        </div>
      </header>

      <section className="panel sprite-sample">
        <label htmlFor="sprite-sample"><strong>Sample line</strong></label>
        <textarea id="sprite-sample" value={sample} onChange={(event) => { setSample(event.target.value); setSampleEnglish(''); }} rows={2} />
        {examples.length > 1 && (
          <div className="sprite-examples" role="group" aria-label="Sample examples">
            <span className="muted small">Examples:</span>
            {examples.map((example) => (
              <button
                type="button"
                className={`sprite-example-button${sample === example.target && sampleEnglish === example.english ? ' is-active' : ''}`}
                key={example.id}
                onClick={() => { setSample(example.target); setSampleEnglish(example.english); }}
              >
                {example.label}
              </button>
            ))}
          </div>
        )}
        <div className="row">
          <button className="primary" onClick={speaking ? stopSample : readSample} disabled={!sample.trim()}>{speaking ? '■ Stop reading' : '▶ Read sample aloud'}</button>
          <span className="muted small">Voice: {languageName(language)} · {languageLocale(language)}</span>
        </div>
        {error && <p className="error" role="status">{error}</p>}
      </section>

      <section className="sprite-grid sprite-expression-grid" aria-label="Roleplay AI mood sprite examples">
        {EXPRESSIONS.map((expression) => (
          <article className={`panel sprite-card sprite-card-${expression.id}${speaking ? ' is-speaking' : ''}`} key={expression.id}>
            <div className="sprite-card-head">
              <div><span className="sprite-index">AI mood: {expression.id}</span><h2>{expression.title}</h2><p className="muted small">{expression.description}</p></div>
              <span className="sprite-state">{speaking ? 'Speaking' : 'Ready'}</span>
            </div>
            <div className="sprite-roleplay-sample" aria-label={`${expression.title} roleplay reply ${speaking ? 'speaking' : 'ready'}`}>
              <div className="roleplay-teacher-row is-preview">
                <div className={`roleplay-sprite${speaking ? ' is-speaking' : ''}`} aria-hidden="true">
                  <pre className="roleplay-sprite-art">{buildRoleplaySpriteArt(definition, expression.id, speaking ? mouthFrame : undefined)}</pre>
                </div>
                <div className="bubble teacher">
                  <span className="target-text" lang={language}>{sample || definition.greeting}</span>
                  {sampleEnglish && <span className="small muted">{sampleEnglish}</span>}
                  <span className="icon-btn sprite-bubble-speak" aria-hidden="true">🔊</span>
                </div>
              </div>
            </div>
            <p className="muted small sprite-note">{speaking ? 'Reading your sample aloud' : 'Ready to read your sample'}</p>
          </article>
        ))}
      </section>
      <p className="muted small sprite-footnote">Mouth movement is an approximate speaking animation; exact phoneme timing is not available from browser speech playback.</p>
    </main>
  );
}
