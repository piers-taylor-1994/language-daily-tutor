'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { XP } from '@/lib/game';
import { isCorrect, shuffle } from '@/lib/normalize';
import { playSfx } from '@/lib/sfx';
import { speakLanguage } from '@/lib/speech';
import { languageDefinition, languageName } from '@/lib/languages';
import { useTargetLanguage } from '@/lib/use-target-language';
import type { Vocab } from '@/lib/types';

// Bonus games. Each one only reports words the learner got right. Those words join the library.
export type GameKind = 'memory' | 'wordToPicture' | 'pictureToWord' | 'speed' | 'listen' | 'write';
export type GameResult = { xp: number; learned: Vocab[] };
type GameProps = { vocab: Vocab[]; onDone: (result: GameResult) => void };

const ROUNDS = 4;
const SPEED_MS = 25000;

export const GAME_INFO: Record<GameKind, { title: string; help: string }> = {
  memory: { title: 'Memory Match', help: 'Find the target-language and English pairs.' },
  wordToPicture: { title: 'Which picture?', help: 'Read the word, then tap the matching picture.' },
  pictureToWord: { title: 'Which word?', help: 'Look at the picture, then tap the matching word.' },
  speed: { title: 'Speed Round', help: 'Pick the meaning before time runs out.' },
  listen: { title: 'Listen & Pick', help: 'Listen, then tap the meaning.' },
  write: { title: 'Write It', help: 'See the meaning and type the answer.' },
};

// The bonus round is one active practice game; memory match is retained in code
// for compatibility but is no longer selected because it is less useful practice.
export function pickBonusGames(): GameKind[] {
  const quizzes: GameKind[] = ['wordToPicture', 'pictureToWord', 'speed', 'listen', 'write'];
  return [quizzes[Math.floor(Math.random() * quizzes.length)]];
}

function GameHead({ kind }: { kind: GameKind }) {
  return (
    <div className="game-head">
      <strong>{GAME_INFO[kind].title}</strong>
      <span className="muted small">{GAME_INFO[kind].help}</span>
    </div>
  );
}

export function GameRound({ kind, vocab, onDone }: GameProps & { kind: GameKind }) {
  if (kind === 'memory') return <MemoryMatch vocab={vocab} onDone={onDone} />;
  if (kind === 'speed') return <SpeedRound vocab={vocab} onDone={onDone} />;
  if (kind === 'write') return <WriteGame vocab={vocab} onDone={onDone} />;
  return <QuizGame mode={kind} vocab={vocab} onDone={onDone} />;
}

function WriteGame({ vocab, onDone }: GameProps) {
  const language = useTargetLanguage();
  const rounds = useMemo(() => shuffle(vocab).slice(0, ROUNDS), [vocab]);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [checked, setChecked] = useState<boolean | null>(null);
  const [xp, setXp] = useState(0);
  const [learned, setLearned] = useState<Vocab[]>([]);
  const round = rounds[index];
  if (!round) return null;

  function check() {
    if (checked !== null) return;
    const ok = isCorrect(typed, round.target, [], language);
    setChecked(ok);
    if (ok) {
      playSfx('correct');
      setXp((value) => value + XP.correct);
      setLearned((items) => [...items, round]);
    } else playSfx('wrong');
  }

  function next() {
    if (index === rounds.length - 1) onDone({ xp, learned });
    else { setIndex((value) => value + 1); setTyped(''); setChecked(null); }
  }

  return <div className="game">
    <GameHead kind="write" />
    <div className="muted small">Question {index + 1} of {rounds.length}</div>
    <div className="emoji-big">{round.emoji}</div>
    <div className="english">{round.english}</div>
    <form className="row" onSubmit={(event) => { event.preventDefault(); if (typed.trim()) check(); }}>
      <input className="grow" value={typed} onChange={(event) => setTyped(event.target.value)} placeholder={`Type the ${languageName(language)}`} disabled={checked !== null} autoFocus dir={languageDefinition(language).direction} />
      {checked === null && <button className="primary" type="submit" disabled={!typed.trim()}>Check</button>}
    </form>
    {checked !== null && <div className={`feedback ${checked ? 'good pop' : 'bad shake'}`}><strong>{checked ? `Correct! +${XP.correct} XP` : 'Not quite.'}</strong><div className="target-text" lang={language}>{round.target} = {round.english}</div><button className="primary" onClick={next}>{index === rounds.length - 1 ? 'Finish game' : 'Next'}</button></div>}
    <div className="muted small">+{xp} XP so far</div>
  </div>;
}

// ---------- Memory match ----------

function MemoryMatch({ vocab, onDone }: GameProps) {
  const pairs = useMemo(() => shuffle(vocab).slice(0, ROUNDS), [vocab]);
  const tiles = useMemo(
    () => shuffle(pairs.flatMap((v, pairId) => [
      { key: `${pairId}-target`, pairId, lang: 'target' as const, label: v.target, emoji: v.emoji },
      { key: `${pairId}-en`, pairId, lang: 'en' as const, label: v.english, emoji: v.emoji },
    ])),
    [pairs],
  );
  const [open, setOpen] = useState<string[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [xp, setXp] = useState(0);
  const [checking, setChecking] = useState(false);

  // Two tiles are open: compare them after a short pause, then turn back or keep them.
  useEffect(() => {
    if (open.length !== 2) return;
    setChecking(true);
    const [first, second] = open.map((key) => tiles.find((t) => t.key === key)!);
    const timer = window.setTimeout(() => {
      if (first.pairId === second.pairId) {
        playSfx('correct');
        setMatched((m) => [...m, first.pairId]);
        setXp((x) => x + XP.correct);
      } else {
        playSfx('wrong');
      }
      setOpen([]);
      setChecking(false);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [open, tiles]);

  function flip(key: string) {
    const tile = tiles.find((t) => t.key === key);
    if (!tile || checking || open.length === 2 || open.includes(key) || matched.includes(tile.pairId)) return;
    setOpen([...open, key]);
  }

  const allMatched = matched.length === pairs.length;

  return (
    <div className="game">
      <GameHead kind="memory" />
      <div className="memory-grid">
        {tiles.map((t) => {
          const isMatched = matched.includes(t.pairId);
          const shown = isMatched || open.includes(t.key);
          return (
            <button
              key={t.key}
              className={`mem-tile${shown ? ' shown' : ''}${isMatched ? ' matched' : ''}`}
              onClick={() => flip(t.key)}
              aria-label={shown ? t.label : 'Hidden card'}
            >
              {shown ? (
                <>
                  <span className="emoji">{t.emoji}</span>
                  <span className={t.lang === 'target' ? 'target-text' : 'english'}>{t.label}</span>
                </>
              ) : (
                '❓'
              )}
            </button>
          );
        })}
      </div>
      <div className="muted small">Matched {matched.length}/{pairs.length} · +{xp} XP</div>
      {allMatched && (
        <button className="primary" onClick={() => onDone({ xp, learned: pairs })}>Continue</button>
      )}
    </div>
  );
}

// ---------- Picture / word / listening quizzes ----------

type QuizMode = Exclude<GameKind, 'memory' | 'speed'>;

function QuizGame({ mode, vocab, onDone }: GameProps & { mode: QuizMode }) {
  const language = useTargetLanguage();
  const rounds = useMemo(() => {
    return shuffle(vocab).slice(0, ROUNDS).map((target) => {
      const distractors = shuffle(vocab.filter((v) => v.target !== target.target)).slice(0, 3);
      return { target, options: shuffle([target, ...distractors]) };
    });
  }, [vocab]);

  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [xp, setXp] = useState(0);
  const [learned, setLearned] = useState<Vocab[]>([]);
  const round = rounds[index];
  const isLast = index >= rounds.length - 1;

  // Listening round: say the word when each question appears.
  useEffect(() => {
    if (mode === 'listen' && round) speakLanguage(round.target.target, language);
  }, [index, mode, round]);

  function pick(option: Vocab) {
    if (picked !== null) return;
    setPicked(option.target);
    if (option.target === round.target.target) {
      playSfx('correct');
      setXp((x) => x + XP.correct);
      setLearned((l) => [...l, round.target]);
    } else {
      playSfx('wrong');
    }
  }

  function next() {
    if (isLast) {
      onDone({ xp, learned });
      return;
    }
    setPicked(null);
    setIndex(index + 1);
  }

  const labelOf = (v: Vocab) => (mode === 'wordToPicture' ? v.emoji : mode === 'pictureToWord' ? v.target : v.english);
  const isEmoji = mode === 'wordToPicture';
  const answered = picked !== null;

  return (
    <div className="game">
      <GameHead kind={mode} />
      <div className="muted small">Question {index + 1} of {rounds.length}</div>

      {mode === 'wordToPicture' && (
        <>
          <div className="target-big" lang={language}>{round.target.target}</div>
          {round.target.romanization && <div className="romanization">{round.target.romanization}</div>}
        </>
      )}
      {mode === 'pictureToWord' && <div className="emoji-big">{round.target.emoji}</div>}
      {mode === 'listen' && (
          <button className="listen-btn" onClick={() => speakLanguage(round.target.target, language)} aria-label="Play the word again">🔊</button>
      )}

      <div className="choices">
        {round.options.map((option) => {
          const state = answered
            ? option.target === round.target.target ? 'correct' : option.target === picked ? 'wrong' : ''
            : '';
          return (
            <button
              key={option.target}
              className={`choice${isEmoji ? ' emoji-choice' : ''} ${state}`}
              disabled={answered}
              onClick={() => pick(option)}
            >
              {labelOf(option)}
            </button>
          );
        })}
      </div>

      {answered && (
        <div className={`feedback ${picked === round.target.target ? 'good pop' : 'bad shake'}`}>
          <strong>{picked === round.target.target ? `Yes! +${XP.correct} XP` : 'Not this time.'}</strong>
          <div className="target-text" lang={language}>{round.target.target} = {round.target.english}</div>
          <button className="primary" onClick={next}>{isLast ? 'Finish game' : 'Next'}</button>
        </div>
      )}
      <div className="muted small">+{xp} XP so far</div>
    </div>
  );
}

// ---------- Speed round ----------

function SpeedRound({ vocab, onDone }: GameProps) {
  const deck = useMemo(() => shuffle([...vocab, ...vocab, ...vocab]), [vocab]);
  const [index, setIndex] = useState(0);
  const [msLeft, setMsLeft] = useState(SPEED_MS);
  const [picked, setPicked] = useState<string | null>(null);
  const [xp, setXp] = useState(0);
  const [learned, setLearned] = useState<Vocab[]>([]);
  const finished = useRef(false);

  const target = deck[index % deck.length];
  const options = useMemo(
    () => shuffle([target, ...shuffle(vocab.filter((v) => v.target !== target.target)).slice(0, 3)]),
    [target, vocab],
  );

  // The clock.
  useEffect(() => {
    const id = window.setInterval(() => setMsLeft((ms) => Math.max(0, ms - 100)), 100);
    return () => window.clearInterval(id);
  }, []);

  // Time's up: report once.
  useEffect(() => {
    if (msLeft === 0 && !finished.current) {
      finished.current = true;
      onDone({ xp, learned });
    }
  }, [msLeft, onDone, xp, learned]);

  // Brief pause after each answer, then the next word.
  useEffect(() => {
    if (picked === null) return;
    const timer = window.setTimeout(() => {
      setPicked(null);
      setIndex((i) => i + 1);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [picked]);

  function answer(option: Vocab) {
    if (picked !== null || msLeft === 0) return;
    setPicked(option.target);
    if (option.target === target.target) {
      playSfx('correct');
      setXp((x) => x + XP.speed);
      setLearned((l) => (l.some((v) => v.target === target.target) ? l : [...l, target]));
    } else {
      playSfx('wrong');
    }
  }

  return (
    <div className="game">
      <GameHead kind="speed" />
      <div className="timer"><span style={{ width: `${(msLeft / SPEED_MS) * 100}%` }} /></div>
      <div className="target-big">{target.target}</div>
      <div className="choices">
        {options.map((option) => {
          const state = picked !== null
            ? option.target === target.target ? 'correct' : option.target === picked ? 'wrong' : ''
            : '';
          return (
            <button key={option.target} className={`choice ${state}`} disabled={picked !== null || msLeft === 0} onClick={() => answer(option)}>
              {option.english}
            </button>
          );
        })}
      </div>
      <div className="muted small">{Math.ceil(msLeft / 1000)}s · +{xp} XP</div>
    </div>
  );
}
