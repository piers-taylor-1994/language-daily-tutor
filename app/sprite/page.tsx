'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Controls } from '@/components/Controls';
import { ENABLED_LANGUAGE_CODES, languageDefinition, languageLocale, languageName } from '@/lib/languages';
import { useTargetLanguage } from '@/lib/use-target-language';

const DESIGNS = [
  { id: 'emoji', title: 'Emoji face', description: 'Friendly and familiar', idle: '🙂', mouths: ['😮', '🙂', '😮'] },
  { id: 'pixel', title: 'Pixel sprite', description: 'A little retro game character', idle: '▱', mouths: ['□', 'o', '▱'] },
  { id: 'minimal', title: 'Minimal face', description: 'Quiet, expressive geometry', idle: '◡', mouths: ['○', '◇', '◡'] },
] as const;

export default function SpritePage() {
  const router = useRouter();
  const language = useTargetLanguage();
  const definition = languageDefinition(language);
  const koreanDefinition = languageDefinition('ko');
  const LANGUAGE_HATS: Record<string, string> = { [language]: definition.spriteHatArt ?? '  /\\\n /__\\' };
  const [speaking, setSpeaking] = useState(false);
  const [mouthFrame, setMouthFrame] = useState(0);
  const [error, setError] = useState('');
  const [sample, setSample] = useState(() => definition.promptExamples.sentence.split('=')[0].trim());

  useEffect(() => {
    setSample(definition.promptExamples.sentence.split('=')[0].trim());
  }, [definition.promptExamples.sentence]);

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
    const voice = window.speechSynthesis.getVoices().find((item) => item.lang.toLowerCase() === utterance.lang.toLowerCase())
      ?? window.speechSynthesis.getVoices().find((item) => item.lang.toLowerCase().startsWith(prefix));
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
          <p className="sprite-eyebrow">Roleplay character concepts</p>
          <h1>Unicode speaking sprites</h1>
          <p className="muted small">Compare three character styles reading the same sample aloud in {languageName(language)}.</p>
        </div>
        <div className="top-actions">
          <Controls />
          <button className="link" onClick={() => router.push('/')}>Back to app</button>
        </div>
      </header>

      <section className="panel sprite-sample">
        <label htmlFor="sprite-sample"><strong>Sample line</strong></label>
        <textarea id="sprite-sample" value={sample} onChange={(event) => setSample(event.target.value)} rows={2} />
        <div className="row">
          <button className="primary" onClick={speaking ? stopSample : readSample} disabled={!sample.trim()}>{speaking ? '■ Stop reading' : '▶ Read sample aloud'}</button>
          <span className="muted small">Voice: {languageName(language)} · {languageLocale(language)}</span>
        </div>
        {error && <p className="error" role="status">{error}</p>}
      </section>

      <section className="sprite-grid" aria-label="Sprite design examples">
        {DESIGNS.map((design, index) => (
          <article className={`panel sprite-card sprite-card-${design.id}${speaking ? ' is-speaking' : ''}`} key={design.id}>
            <div className="sprite-card-head">
              <div><span className="sprite-index">0{index + 1}</span><h2>{design.title}</h2><p className="muted small">{design.description}</p></div>
              <span className="sprite-state">{speaking ? 'Speaking' : 'Ready'}</span>
            </div>
            <div className="sprite-stage" aria-label={`${design.title} ${speaking ? 'speaking' : 'idle'}`}>
              {design.id === 'pixel' ? (
                <pre className="sprite-pixel" aria-hidden="true">{`    ${LANGUAGE_HATS[language] ?? '♧'}\n  .---.\n / o o \\\n|   ${speaking ? design.mouths[mouthFrame] : design.idle}   |\n \\_____/`}</pre>
              ) : design.id === 'minimal' ? (
                <div className="sprite-minimal" aria-hidden="true"><span className="sprite-eyes">●　●</span><span className="sprite-minimal-mouth">{speaking ? design.mouths[mouthFrame] : design.idle}</span></div>
              ) : (
                <span className="sprite-emoji" aria-hidden="true">{speaking ? design.mouths[mouthFrame] : design.idle}</span>
              )}
              {speaking && <span className="sprite-soundwave" aria-hidden="true"><i /><i /><i /></span>}
            </div>
            <div className="sprite-chat-bubble">
              <span className="sprite-speaker">Tutor</span>
              <span className="target-text" lang={language}>{sample || definition.greeting}</span>
            </div>
            <p className="muted small sprite-note">{design.id === 'emoji' ? 'Expressive emoji mouth frames' : design.id === 'pixel' ? 'Monospace text sprite with a changing mouth' : 'Simple eyes and geometric mouth shapes'}</p>
          </article>
        ))}
      </section>
      <section className="panel sprite-language-panel">
        <div>
          <h2>Pixel sprites · all supported languages</h2>
          <p className="muted small">Compare the Unicode-built hats for each enabled language. These sprites animate with the sample above.</p>
        </div>
        <div className="sprite-language-grid">
          {ENABLED_LANGUAGE_CODES.map((code) => {
            const spriteLanguage = languageDefinition(code);
            return (
              <article className={`sprite-language-card${speaking ? ' is-speaking' : ''}`} key={code}>
                <div className="sprite-language-title">
                  <strong>{spriteLanguage.name}</strong>
                  <span className="muted small">{spriteLanguage.nativeName}</span>
                </div>
                <div className="sprite-language-stage">
                  <pre className="sprite-pixel sprite-pixel-gallery" aria-hidden="true">{`    ${spriteLanguage.spriteHatArt ?? ' /‾‾\\\n/____\\'}\n  .---.\n / o o \\\n|   ${speaking ? ['□', 'o', '▱'][mouthFrame] : '▱'}   |\n \\_____/`}</pre>
                </div>
              </article>
            );
          })}
        </div>
      </section>
      <p className="muted small sprite-footnote">Mouth movement is an approximate speaking animation; exact phoneme timing is not available from browser speech playback.</p>
      <section className="panel sprite-roleplay-preview">
        <div>
          <span className="sprite-eyebrow">Layout mockup · Korean roleplay</span>
          <h2>In conversation</h2>
          <p className="muted small">A preview of the pixel sprite beside a tutor reply in the roleplay chat.</p>
        </div>
        <div className="chat sprite-roleplay-chat" aria-label="Example Korean roleplay conversation">
          <div className="bubble learner target-text" lang="ko">오늘 공원에 갈래?</div>
          <div className="sprite-roleplay-reply">
            <div className="sprite-roleplay-avatar" aria-label="Korean pixel sprite">
              <pre className="sprite-pixel">{`    ${koreanDefinition.spriteHatArt ?? '  _____\n /     \\\n/_______\\'}\n  .---.\n / o o \\\n|   ▱   |\n \\_____/`}</pre>
            </div>
            <div className="bubble teacher sprite-roleplay-bubble">
              <span className="target-text" lang="ko">응, 좋아! 같이 가자.</span>
              <span className="small muted">Yeah, sounds good! Let&apos;s go together.</span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
