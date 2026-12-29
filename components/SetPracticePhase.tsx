'use client';

import { useEffect, useRef, useState } from 'react';
import { post } from '@/lib/api';
import { checkDrillAnswer } from '@/lib/check';
import { languageDefinition, type LanguageCode } from '@/lib/languages';
import { playSfx } from '@/lib/sfx';
import { buildPracticeSet } from '@/lib/practice';
import type { Phrase, PracticeSet, PracticeSetDrill } from '@/lib/types';
import { DrillView } from './DrillView';
import { SpeakButton } from './Speak';
import { Waiting } from './Waiting';

type Item = { id: number; drill: PracticeSetDrill };
type Checked = { ok: boolean; guess: string };

type Props = {
  words: Phrase[];
  language: LanguageCode;
  strict: boolean;
  distractors?: Phrase[];
  initialSet?: PracticeSet | null;
  onDone: () => void;
  onActivity?: () => void;
};

// Drills a hand-picked set of words or phrases, using only the lesson drill
// UI. An item missed on the first try in a round is re-drilled in the next
// round until a whole round is answered correctly first try. No XP or history.
export function SetPracticePhase({ words, language, strict, distractors, initialSet, onDone, onActivity }: Props) {
  const [set, setSet] = useState<PracticeSet | null>(initialSet ?? null);
  const [error, setError] = useState('');
  const [stage, setStage] = useState<'intro' | 'round' | 'done'>('intro');
  const [round, setRound] = useState(1);
  const [items, setItems] = useState<Item[]>(() => (initialSet ? initialSet.drills.map((drill, index) => ({ id: index, drill })) : []));
  const [checked, setChecked] = useState<Checked | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkNote, setCheckNote] = useState('');
  const [missed, setMissed] = useState<string[]>([]);
  const [missCounts, setMissCounts] = useState<Record<string, number>>({});
  const [roundSolved, setRoundSolved] = useState(0);
  const [roundTotal, setRoundTotal] = useState(initialSet?.drills.length ?? 0);
  const started = useRef(Boolean(initialSet));
  const activityRecorded = useRef(false);
  const nextId = useRef(initialSet?.drills.length ?? 0);
  const roundWords = useRef<Phrase[]>(initialSet?.words ?? []);

  useEffect(() => {
    if (initialSet) {
      if (!initialSet.drills.length) setError('Could not build drills for those phrases.');
      return;
    }
    if (started.current) return;
    started.current = true;
    post<PracticeSet>('/api/practice-set', { targets: words.map((word) => word.target) })
      .then((data) => {
        if (!data.drills.length) throw new Error('Could not build drills for those phrases.');
        setSet(data);
        roundWords.current = data.words;
        setItems(data.drills.map((drill) => ({ id: nextId.current++, drill })));
        setRoundTotal(data.drills.length);
      })
      .catch((e) => setError((e as Error).message));
  }, [initialSet, words]);

  const current = items[0];
  const progress = roundTotal ? Math.round((roundSolved / roundTotal) * 100) : 0;
  const definition = languageDefinition(language);

  function startRound() {
    setStage('round');
  }

  async function submit(guess: string) {
    if (!current || checked || checking) return;
    if (!activityRecorded.current) {
      activityRecorded.current = true;
      onActivity?.();
    }
    const { drill } = current;
    setChecking(true);
    setCheckNote('');
    const { ok, note } = await checkDrillAnswer(drill, guess, language);
    setChecking(false);
    setRoundSolved((n) => n + 1);
    if (ok) {
      playSfx('correct');
      setChecked({ ok, guess });
      setCheckNote(note);
    } else {
      playSfx('wrong');
      setChecked({ ok, guess });
      setMissed((list) => (list.includes(drill.wordTarget) ? list : [...list, drill.wordTarget]));
      setMissCounts((counts) => ({ ...counts, [drill.wordTarget]: (counts[drill.wordTarget] ?? 0) + 1 }));
    }
  }

  function next() {
    if (items.length <= 1) {
      finishRound();
      return;
    }
    setChecked(null);
    setCheckNote('');
    setItems((list) => list.slice(1));
  }

  function finishRound() {
    const missedNow = missed;
    if (!missedNow.length) {
      setStage('done');
      return;
    }
    const nextWords = (roundWords.current.length ? roundWords.current : set?.words ?? []).filter((word) => missedNow.includes(word.target));
    if (!nextWords.length) {
      setStage('done');
      return;
    }
    const nextRound = round + 1;
    // A one-phrase set still needs choices, so fall back to the learner's other known phrases.
    const pool = set && set.words.length >= 2 ? set.words : distractors ?? set?.words ?? nextWords;
    const drills = buildPracticeSet(nextWords, language, nextRound - 1, pool);
    if (!drills.length) {
      setStage('done');
      return;
    }
    roundWords.current = nextWords;
    setRound(nextRound);
    setItems(drills.map((drill) => ({ id: nextId.current++, drill })));
    setMissed([]);
    setRoundSolved(0);
    setRoundTotal(drills.length);
    setChecked(null);
    setCheckNote('');
  }

  if (error) return <section className="panel"><p className="error">{error}</p><button onClick={onDone}>Back home</button></section>;
  if (!set) return <section className="panel"><Waiting label="Preparing your phrase drill…" /></section>;

  if (stage === 'intro') {
    return (
      <section className="panel">
        <div className="panel-head">
          <h2>Phrase drill</h2>
          <span className="pill">{set.words.length} phrases</span>
        </div>
        <p className="muted small">
          Answer each phrase from memory. Missed phrases come back in a new round until you get every phrase right on the first try.
        </p>
        <ul className="word-list">
          {set.words.map((word) => (
            <li key={word.target} className="word-row">
              <div className="word-emoji">{word.emoji || '✨'}</div>
              <div className="word-body">
                <div className="word-top">
                  <strong className="target-text" lang={language}>{word.target}</strong>
                  {word.romanization && <span className="muted small">{word.romanization}</span>}
                  <span className="muted small">{word.english}</span>
                </div>
                {word.mnemonic && <div className="mnemonic small">🧠 {word.mnemonic}</div>}
              </div>
              <SpeakButton text={word.target} language={language} />
            </li>
          ))}
        </ul>
        <button className="primary big" onClick={startRound}>Start drilling</button>
      </section>
    );
  }

  if (stage === 'done') {
    return (
      <section className="panel center">
        <div className="stars">{'★'.repeat(3)}</div>
        <h2>Phrase set complete!</h2>
        <p className="muted">
          You cleared every phrase on the first try in {round} round{round === 1 ? '' : 's'}.
        </p>
        <ul className="word-list">
          {set.words.map((word) => {
            const extra = missCounts[word.target] ?? 0;
            return (
              <li key={word.target} className="word-row">
                <div className="word-emoji">{word.emoji || '✨'}</div>
                <div className="word-body">
                  <div className="word-top">
                    <strong className="target-text" lang={language}>{word.target}</strong>
                    <span className="muted small">{word.english}</span>
                  </div>
                  <div className="muted small">{extra ? `Needed ${extra} extra ${extra === 1 ? 'try' : 'tries'}.` : 'First try every round.'}</div>
                </div>
                <SpeakButton text={word.target} language={language} />
              </li>
            );
          })}
        </ul>
        <button className="primary big" onClick={onDone}>Done</button>
      </section>
    );
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Phrase drill</h2>
        <span className="pill">Round {round} · {items.length} left</span>
      </div>
      <div className="bar"><span style={{ width: `${progress}%` }} /></div>
      <p className="muted small">{definition.name} · miss a phrase and it comes back next round.</p>

      {current && (
        <DrillView
          key={current.id}
          drill={current.drill}
          kind={current.drill.kind}
          strict={strict}
          locked={!!checked || checking}
          checking={checking}
          language={language}
          onSubmit={submit}
        />
      )}

      {checked && current && (
        <div className={`feedback ${checked.ok ? 'good pop' : 'bad shake'}`}>
          <strong>{checked.ok ? 'Correct!' : 'Not quite.'}</strong>
          {!checked.ok && (
            <div>
              Answer: <span className="target-text" lang={language}>{current.drill.answer}</span>{' '}
              <SpeakButton text={current.drill.answer} language={language} />
              <div className="muted small">This phrase comes back in the next round.</div>
            </div>
          )}
          {current.drill.explanation && <p className="muted">{current.drill.explanation}</p>}
          {checkNote && checked.ok && <p className="muted small">{checkNote}</p>}
          <button className="primary" onClick={next}>Continue</button>
        </div>
      )}

      <button type="button" className="ghost" onClick={onDone}>Stop practice</button>
    </section>
  );
}
