'use client';

import { useState } from 'react';
import { post } from '@/lib/api';
import { XP } from '@/lib/game';
import { isCorrect, shuffle } from '@/lib/normalize';
import { languageDefinition, languageInputPlaceholder, languageWritingPrompt } from '@/lib/languages';
import { playSfx } from '@/lib/sfx';
import type { DeckCard } from '@/lib/types';
import { FixCard } from './FixCard';
import { SpeakButton } from './Speak';
import { useTargetLanguage } from '@/lib/use-target-language';

// flip: see the answer and self-grade (new cards)
// choose: pick the English meaning from three options (learning cards)
// type: write the target text from English, no hints (mature cards, or strict mode)
type Mode = 'flip' | 'choose' | 'type';
type Queued = { card: DeckCard; mode: Mode; options: string[] };

function buildQueue(cards: DeckCard[], deck: DeckCard[], strict: boolean): Queued[] {
  return cards.map((card) => {
    const others = shuffle(
      deck.filter((c) => c.id !== card.id && c.english !== card.english).map((c) => c.english),
    ).slice(0, 2);
    let mode: Mode = 'flip';
    if (strict || card.box >= 4) mode = 'type';
    else if (card.box >= 2 && others.length === 2) mode = 'choose';
    return { card, mode, options: shuffle([card.english, ...others]) };
  });
}

type Props = { cards: DeckCard[]; deck: DeckCard[]; strict: boolean; onDone: () => void };

export function ReviewPhase({ cards, deck, strict, onDone }: Props) {
  const language = useTargetLanguage();
  const [queue, setQueue] = useState<Queued[]>(() => buildQueue(cards, deck, strict));
  const [revealed, setRevealed] = useState(false);
  const [answer, setAnswer] = useState<{ ok: boolean; guess: string } | null>(null);
  const [typed, setTyped] = useState('');
  const [reviewed, setReviewed] = useState(0);
  const [remembered, setRemembered] = useState(0);
  const [error, setError] = useState('');
  const item = queue[0];

  async function finish(ok: boolean) {
    if (!item) return;
    setError('');
    try {
      await post('/api/progress', { action: 'review', id: item.card.id, remembered: ok });
      setQueue((q) => q.slice(1));
      setRevealed(false);
      setAnswer(null);
      setTyped('');
      setReviewed((n) => n + 1);
      if (ok) setRemembered((n) => n + 1);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function judge(guess: string, ok: boolean) {
    if (answer) return;
    playSfx(ok ? 'correct' : 'wrong');
    setAnswer({ ok, guess });
  }

  // Swaps in an approved correction for the card being shown, and keeps the multiple-choice options in step.
  function applyFix(updated: DeckCard) {
    setQueue((q) => q.map((entry, i) => (i === 0
      ? { ...entry, card: updated, options: shuffle([updated.english, ...entry.options.filter((o) => o !== entry.card.english)]) }
      : entry)));
  }

  if (!item) {
    const ratio = reviewed ? remembered / reviewed : 0;
    const stars = ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1;
    return (
      <section className="panel center">
        <div className="stars">
          {'★'.repeat(stars)}<span className="off">{'★'.repeat(3 - stars)}</span>
        </div>
        <h2>Warm-up done!</h2>
        <p className="muted">{remembered} of {reviewed} remembered · +{remembered * XP.review} XP</p>
        <button className="primary big" onClick={onDone}>Start the new quest</button>
      </section>
    );
  }

  const { card, mode, options } = item;

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Warm-up</h2>
        <span className="pill">{mode === 'flip' ? 'Look' : mode === 'choose' ? 'Pick' : 'Type'} · {queue.length} left</span>
      </div>

      {mode === 'flip' && (
        <div className="memory-card">
          {card.emoji && <div className="emoji-big">{card.emoji}</div>}
          <div className="target-big" lang={language}>{card.target}</div>
          <SpeakButton text={card.target} />
          {revealed ? (
            <>
              {card.romanization && <div className="romanization">{card.romanization}</div>}
              <div className="english">{card.english}</div>
              {card.mnemonic && <div className="mnemonic">🧠 {card.mnemonic}</div>}
              <div className="row">
                <button onClick={() => finish(false)}>Didn't know</button>
                <button className="primary" onClick={() => finish(true)}>Knew it</button>
              </div>
            </>
          ) : (
            <button className="primary" onClick={() => setRevealed(true)}>Show meaning</button>
          )}
        </div>
      )}

      {mode === 'choose' && (
        <div className="drill">
          {card.emoji && <div className="emoji-big">{card.emoji}</div>}
          <div className="target-big" lang={language}>{card.target}</div>
          <p className="muted">What does it mean?</p>
          <div className="choices">
            {options.map((option) => {
              const state = answer
                ? option === card.english ? 'correct' : option === answer.guess && !answer.ok ? 'wrong' : ''
                : '';
              return (
                <button key={option} className={`choice ${state}`} disabled={!!answer} onClick={() => judge(option, option === card.english)}>
                  {option}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {mode === 'type' && (
        <form
          className="drill"
          onSubmit={(e) => {
            e.preventDefault();
            if (typed.trim()) judge(typed, isCorrect(typed, card.target, [], language));
          }}
        >
          {card.emoji && <div className="emoji-big">{card.emoji}</div>}
          <p className="prompt">{card.english}</p>
          <p className="muted small">{languageWritingPrompt(language)}</p>
          <div className="row">
            <input className="grow" value={typed} onChange={(e) => setTyped(e.target.value)} disabled={!!answer} placeholder={languageInputPlaceholder(language)} dir={languageDefinition(language).direction} autoFocus />
            <button type="submit" className="primary" disabled={!!answer || !typed.trim()}>Check</button>
          </div>
        </form>
      )}

      {answer && mode !== 'flip' && (
        <div className={`feedback ${answer.ok ? 'good pop' : 'bad shake'}`}>
          <strong>{answer.ok ? 'Got it!' : 'Not quite'}</strong>
          {!answer.ok && <div>Answer: <span className="target-text" lang={language}>{card.target}</span> <SpeakButton text={card.target} /></div>}
          {card.mnemonic && <div className="mnemonic">🧠 {card.mnemonic}</div>}
          <button className="primary" onClick={() => finish(answer.ok)}>Next</button>
        </div>
      )}

      {!answer && <FixCard card={card} onSaved={applyFix} />}
      {error && <p className="error">{error}</p>}
      <button type="button" className="ghost" onClick={onDone}>Skip rest of warm-up</button>
    </section>
  );
}
