'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { XP } from '@/lib/game';
import { isCorrect, shuffle } from '@/lib/normalize';
import { languageDefinition, languageInputPlaceholder, languageName, type LanguageCode } from '@/lib/languages';
import { playSfx } from '@/lib/sfx';
import type { Drill, DrillKind, DrillResult, Lesson, Vocab } from '@/lib/types';
import { GameKind, GameResult, GameRound, pickBonusGames } from './Games';
import { SpeakButton } from './Speak';
import { Waiting } from './Waiting';
import { useTargetLanguage } from '@/lib/use-target-language';

const LEVELS: { kind: DrillKind; label: string; icon: string }[] = [
  { kind: 'picture', label: 'Picture', icon: '🖼️' },
  { kind: 'choose', label: 'Pick', icon: '🎯' },
  { kind: 'build', label: 'Build', icon: '🧩' },
  { kind: 'typeHint', label: 'Type', icon: '⌨️' },
  { kind: 'typeStrict', label: 'Strict', icon: '🔥' },
  { kind: 'script', label: 'Write', icon: '✍️' },
];

type Item = { id: number; index: number; drill: Drill; attempts: number };
type Checked = { ok: boolean; guess: string; gained: number };

type Props = { strict: boolean; repeatBlock?: string; onDone: (lesson: Lesson, result: DrillResult) => void; onActivity?: () => void };

export function LessonPhase({ strict, repeatBlock, onDone, onActivity }: Props) {
  const language = useTargetLanguage();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [error, setError] = useState('');
  const [stage, setStage] = useState<'intro' | 'quest' | 'bonus' | 'done'>('intro');
  const [bonusGames, setBonusGames] = useState<GameKind[]>([]);
  const [gameIndex, setGameIndex] = useState(0);
  const [bonusXp, setBonusXp] = useState(0);
  const [learned, setLearned] = useState<Vocab[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkNote, setCheckNote] = useState('');
  const [solved, setSolved] = useState<number[]>([]);
  const [firstTry, setFirstTry] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [xp, setXp] = useState(0);
  const [misses, setMisses] = useState<DrillResult['misses']>([]);
  const [retryTarget, setRetryTarget] = useState(0);
  const started = useRef(false);
  const activityRecorded = useRef(false);
  const nextId = useRef(0);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    api<Lesson>('/api/lesson', { method: 'POST', body: JSON.stringify(repeatBlock ? { repeatBlock } : {}) })
      .then((data) => setLesson({ ...data, drills: data.drills.map((d) => ({ ...d, choices: shuffle(d.choices) })) }))
      .catch((e) => setError((e as Error).message));
  }, []);

  if (error) return <section className="panel"><p className="error">{error}</p></section>;
  if (!lesson) return <section className="panel"><Waiting label="Building your quest…" /></section>;

  const { pattern, drills } = lesson;
  const current = items[0];

  function startQuest() {
    setItems(drills.map((drill, index) => ({ id: nextId.current++, index, drill, attempts: 0 })));
    setStage('quest');
  }

  async function submit(guess: string) {
    if (!current || checked || checking) return;
    if (!activityRecorded.current) {
      activityRecorded.current = true;
      onActivity?.();
    }
    const { drill, index, attempts } = current;
    setChecking(true);
    setCheckNote('');
    let ok = isCorrect(guess, drill.answer, drill.alternatives, language);
    let note = '';
    if (['typeHint', 'typeStrict', 'script'].includes(drill.kind)) {
      try {
        const result = await api<{ ok: boolean; note?: string }>('/api/check-answer', {
          method: 'POST',
          body: JSON.stringify({ guess, answer: drill.answer, prompt: drill.prompt }),
        });
        ok = result.ok;
        note = result.note || '';
      } catch {
        // Keep the local check available if the optional AI judgement is unavailable.
      }
    }

    if (ok) {
      const nextCombo = combo + 1;
      const gained = XP.correct
        + (attempts === 0 ? XP.firstTry : 0)
        + (nextCombo >= XP.combo ? XP.combo : 0);
      playSfx('correct');
      setXp((x) => x + gained);
      setSolved((s) => (s.includes(index) ? s : [...s, index]));
      if (attempts === 0) setFirstTry((n) => n + 1);
      setCombo(nextCombo);
      setBestCombo((b) => Math.max(b, nextCombo));
      setChecked({ ok, guess, gained });
      setCheckNote(note);
    } else {
      playSfx('wrong');
      setCombo(0);
      setChecked({ ok, guess, gained: 0 });
      if (attempts === 0) {
        setMisses((m) => [...m, { prompt: drill.prompt, answer: drill.answer, guess }]);
        // Wrong on the first try: the level comes back at the end of the quest.
        setItems((list) => [...list, { ...current, id: nextId.current++, attempts: 1 }]);
      }
    }
    setChecking(false);
  }

  // Quest levels finished: go to the bonus games if there are enough words, otherwise finish.
  function finishQuest() {
    setChecked(null);
    if (lesson && lesson.vocab.length >= 4) {
      setBonusGames(pickBonusGames());
      setGameIndex(0);
      setStage('bonus');
    } else {
      setStage('done');
    }
  }

  function next() {
    if (items.length <= 1) {
      finishQuest();
      return;
    }
    setChecked(null);
    setItems((list) => list.slice(1));
  }

  function gameDone(result: GameResult) {
    setBonusXp((x) => x + result.xp);
    setLearned((l) => [...l, ...result.learned.filter((v) => !l.some((w) => w.target === v.target))]);
    if (gameIndex + 1 < bonusGames.length) setGameIndex((i) => i + 1);
    else setStage('done');
  }

  const progress = Math.round((solved.length / drills.length) * 100);
  const stars = firstTry / drills.length >= 0.8 ? 3 : firstTry / drills.length >= 0.5 ? 2 : 1;
  const mastery = firstTry / (retryTarget || drills.length) >= 0.8 ? 'ready' : 'practice';

  function retryWeakLevels() {
    const weakIndexes = [...new Set(misses.map((miss) => drills.findIndex((drill) => drill.prompt === miss.prompt)))].filter((index) => index >= 0);
    setItems(weakIndexes.map((index) => ({ id: nextId.current++, index, drill: drills[index], attempts: 0 })));
    setRetryTarget(weakIndexes.length);
    setSolved([]);
    setFirstTry(0);
    setMisses([]);
    setCombo(0);
    setChecked(null);
    setStage('quest');
  }

  if (stage === 'intro') {
    const isPuzzle = lesson.mode === 'puzzle';
    const block = lesson.block;
    return (
      <section className="panel">
        <div className="panel-head">
          <h2>{repeatBlock ? 'Practice lesson' : isPuzzle ? 'Puzzle' : 'New building block'}: {pattern.title}</h2>
          <span className="pill">{drills.length} levels</span>
        </div>

        {lesson.learningUnit && (
          <div className="lesson-unit-note">
            <div className="home-eyebrow"><span>{lesson.learningUnit.title}</span><span>Step {lesson.learningUnit.step} of {lesson.learningUnit.total}</span></div>
            <p className="muted small">{lesson.learningUnit.goal}</p>
          </div>
        )}

        {isPuzzle ? (
          <div className="learned-chips">
            {lesson.combines.map((k) => <span key={k} className="pill">🧩 {k}</span>)}
          </div>
        ) : (
          block && <p className="muted small">{repeatBlock ? 'Practising' : 'New block'}: <strong>{block.target}</strong> = {block.english}</p>
        )}

        <div className="memory-card">
          {pattern.emoji && <div className="emoji-big">{pattern.emoji}</div>}
          <div className="target-big">{pattern.target}</div>
          {pattern.romanization && <div className="romanization">{pattern.romanization}</div>}
          <div className="english">{pattern.english}</div>
          {pattern.mnemonic && <div className="mnemonic">🧠 {pattern.mnemonic}</div>}
          {!isPuzzle && block?.mnemonic && <div className="mnemonic">🧠 {block.mnemonic}</div>}
        </div>

        <div className="rule"><strong>Remember:</strong> {pattern.rule}</div>
        <p>{pattern.explanation}</p>
        <p className="muted small">Examples (just read them, you only need the pattern above):</p>
        <ul className="examples">
          {pattern.examples.map((ex) => (
            <li key={ex.target}>
              <span><strong>{ex.target}</strong><span className="muted"> — {ex.english}</span></span>
              <SpeakButton text={ex.target} language={language} />
            </li>
          ))}
        </ul>
        <button className="primary big" onClick={startQuest}>Start the quest</button>
      </section>
    );
  }

  if (stage === 'done') {
    const totalXp = xp + bonusXp;
    return (
      <section className="panel center">
        <div className="stars">{'★'.repeat(stars)}<span className="off">{'★'.repeat(3 - stars)}</span></div>
        <h2>{mastery === 'ready' ? 'Quest complete!' : 'One more quick practice'}</h2>
        <p className="muted">{mastery === 'ready'
          ? 'You are ready to use this pattern in a conversation.'
          : 'You got there with some help. Let’s strengthen the levels that needed a second try.'}</p>
        <div className="stats">
          <div><span className="stat">{repeatBlock ? totalXp : `+${totalXp}`}</span><span className="muted small">{repeatBlock ? 'practice XP' : 'XP'}</span></div>
          <div><span className="stat">{solved.length}/{drills.length}</span><span className="muted small">levels</span></div>
          <div><span className="stat">{firstTry}</span><span className="muted small">first try</span></div>
          <div><span className="stat">{learned.length}</span><span className="muted small">words won</span></div>
        </div>
        {learned.length > 0 && (
          <div className="learned-chips">
            {learned.map((v) => (
              <span key={v.target} className="pill">{v.emoji} {v.target} — {v.english}</span>
            ))}
          </div>
        )}
        {mastery === 'practice' && (
          <button className="big-secondary" onClick={retryWeakLevels}>Practice weak levels</button>
        )}
        <button
          className="primary big"
          onClick={() => onDone(lesson, {
            correct: solved.length,
            total: drills.length,
            firstTry,
            bestCombo,
            xp: totalXp,
            misses,
            learned,
            mastery,
          })}
        >
          {mastery === 'ready' ? 'Continue to roleplay' : 'Continue anyway'}
        </button>
      </section>
    );
  }

  if (stage === 'bonus') {
    const kind = bonusGames[gameIndex];
    return (
      <section className="panel">
        <div className="panel-head">
          <h2>Bonus round</h2>
          <span className="pill">Game {gameIndex + 1} of {bonusGames.length}</span>
        </div>
        <p className="muted small">Only words you get right here join your library.</p>
        {kind && (
          <GameRound key={`${kind}-${gameIndex}`} kind={kind} vocab={lesson.vocab} onDone={gameDone} />
        )}
      </section>
    );
  }

  return (
    <section className="panel">
      <div className="hud">
        <div className="levels">
          {drills.map((drill, i) => {
            const level = LEVELS.find((item) => item.kind === drill.kind);
            const state = solved.includes(i) ? 'done' : current?.index === i ? 'current' : '';
            return (
              <span key={`${drill.kind}-${i}`} className={`level ${state}`} title={level?.label ?? drill.kind}>
                <span>{level?.icon ?? '•'}</span>
                <small>{level?.label ?? drill.kind}</small>
              </span>
            );
          })}
        </div>
        <div className="hud-stats">
          {combo >= 2 && <span className="combo">🔥 ×{combo}</span>}
          <span className="pill">{xp} XP</span>
        </div>
      </div>
      <div className="bar"><span style={{ width: `${progress}%` }} /></div>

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
          <strong>
            {checked.ok ? `Correct! +${checked.gained} XP` : 'Not quite.'}
          </strong>
          {!checked.ok && (
            <div>
              Answer: <span className="target-text" lang={language}>{current.drill.answer}</span>{' '}
              <SpeakButton text={current.drill.answer} language={language} />
              {current.attempts === 0 && <div className="muted small">This level comes back at the end.</div>}
            </div>
          )}
          {current.drill.explanation && <p className="muted">{current.drill.explanation}</p>}
           {checkNote && checked.ok && <p className="muted small">{checkNote}</p>}
           <button className="primary" onClick={next}>Continue</button>
        </div>
      )}
    </section>
  );
}

function DrillView({
  drill,
  kind,
  strict,
  locked,
  checking,
  language,
  onSubmit,
}: {
  drill: Drill;
  kind: DrillKind;
  strict: boolean;
  locked: boolean;
  checking: boolean;
  language: LanguageCode;
  onSubmit: (guess: string) => void;
}) {
  const [typed, setTyped] = useState('');
  const [picked, setPicked] = useState<number[]>([]);
  const tiles = useMemo(() => shuffle(drill.answer.split(/\s+/).filter(Boolean)), [drill.answer]);

  if (kind === 'picture' || kind === 'choose') {
    return (
      <div className="drill">
        {kind === 'picture' ? (
          <>
            {drill.emoji && <div className="emoji-big">{drill.emoji}</div>}
            <p className="prompt">{drill.prompt}</p>
            {!strict && drill.hint && <p className="mnemonic">🧠 {drill.hint}</p>}
          </>
        ) : (
          <p className="prompt">{drill.prompt}</p>
        )}
        <div className="choices">
          {drill.choices.map((choice) => (
            <button key={choice} className="choice" disabled={locked} onClick={() => onSubmit(choice)}>
              {choice}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'build') {
    const guess = picked.map((i) => tiles[i]).join(languageDefinition(language).wordSpacing === 'none' ? '' : ' ');
    return (
      <div className="drill">
        <p className="prompt">{drill.prompt}</p>
        {!strict && drill.hint && <p className="hint">{drill.hint}</p>}
        <div className="tray">
          {picked.length === 0 && <span className="muted small">Tap the words in order</span>}
          {picked.map((i, n) => (
            <button key={n} className="tile used" disabled={locked} onClick={() => setPicked(picked.filter((_, k) => k !== n))}>
              {tiles[i]}
            </button>
          ))}
        </div>
        <div className="tiles">
          {tiles.map((word, i) => (
            <button key={i} className="tile" disabled={locked || picked.includes(i)} onClick={() => setPicked([...picked, i])}>
              {word}
            </button>
          ))}
        </div>
        <div className="row">
          <button onClick={() => setPicked([])} disabled={locked || picked.length === 0}>Clear</button>
          <button className="primary grow" disabled={locked || picked.length === 0} onClick={() => onSubmit(guess)}>Check</button>
        </div>
      </div>
    );
  }

  // Typed levels: typeHint, typeStrict, script
  return (
    <form
      className="drill"
      onSubmit={(e) => {
        e.preventDefault();
        if (typed.trim()) onSubmit(typed);
      }}
    >
      {kind === 'script' ? (
        <>
          <p className="prompt">{drill.prompt}</p>
          {drill.romanization && <div className="romanization big">{drill.romanization}</div>}
        </>
      ) : (
        <>
          <p className="prompt">{drill.prompt}</p>
          {kind === 'typeHint' && !strict && drill.hint && <p className="hint">{drill.hint}</p>}
        </>
      )}
      <div className="row">
        <input
          className="grow"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={kind === 'script' ? languageInputPlaceholder(language) : `Type in ${languageName(language)}`}
          dir={languageDefinition(language).direction}
          disabled={locked}
          autoFocus
        />
        <button type="submit" className="primary" disabled={locked || !typed.trim()}>Check</button>
      </div>
      {checking && <div className="checking-answer"><Waiting label={`Checking your ${languageName(language)}…`} /></div>}
    </form>
  );
}
