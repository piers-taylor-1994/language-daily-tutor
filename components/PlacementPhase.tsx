'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { post } from '@/lib/api';
import { languageDefinition, languageInputPlaceholder, languageName, type LanguageCode } from '@/lib/languages';
import type { PlacementQuestion, PlacementResult, Progress, Stage } from '@/lib/types';
import { Waiting } from './Waiting';

type Props = {
  language: LanguageCode;
  onComplete: (progress: Progress, stages: Stage[]) => void | Promise<void>;
};

const LEVEL_LABELS = {
  beginner: { title: 'Beginner', icon: '🌱', note: 'We will start with the essentials.' },
  elementary: { title: 'Getting started', icon: '🌿', note: 'We will skip the basics you already know.' },
  intermediate: { title: 'Intermediate', icon: '🌳', note: 'We will focus on richer, natural conversation.' },
} as const;

export function PlacementPhase({ language, onComplete }: Props) {
  const [phase, setPhase] = useState<'loading' | 'quiz' | 'assessing' | 'result' | 'error'>('loading');
  const [questions, setQuestions] = useState<PlacementQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState<PlacementResult | null>(null);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const started = useRef(false);

  const load = useCallback(async () => {
    setPhase('loading');
    setError('');
    setIndex(0);
    setAnswers({});
    setTyped('');
    setResult(null);
    try {
      const data = await post<{ questions: PlacementQuestion[] }>('/api/placement', { action: 'start' });
      setQuestions(data.questions);
      setPhase('quiz');
    } catch (e) {
      setError((e as Error).message);
      setPhase('error');
    }
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    load();
  }, [load]);

  const question = questions[index];
  useEffect(() => {
    setTyped(question ? answers[question.id] ?? '' : '');
    // Only refill the input when the question changes or the test reloads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, questions]);

  async function submit(finalAnswers: Record<number, string>) {
    setPhase('assessing');
    setError('');
    try {
      const data = await post<PlacementResult>('/api/placement', {
        action: 'assess',
        questions,
        answers: questions.map((item) => ({ id: item.id, answer: finalAnswers[item.id] ?? '' })),
      });
      setResult(data);
      setPhase('result');
    } catch (e) {
      setError((e as Error).message);
      setPhase('error');
    }
  }

  function next() {
    if (!question) return;
    const value = question.kind === 'type' ? typed : (answers[question.id] ?? '');
    const updated = { ...answers, [question.id]: value };
    setAnswers(updated);
    if (index + 1 < questions.length) {
      setIndex(index + 1);
    } else {
      submit(updated);
    }
  }

  function skip() {
    if (!question) return;
    const updated = { ...answers, [question.id]: '' };
    setAnswers(updated);
    if (index + 1 < questions.length) {
      setIndex(index + 1);
    } else {
      submit(updated);
    }
  }

  if (phase === 'loading') {
    return <section className="panel center"><Waiting label="Writing your placement test…" /><p className="muted small">Just a short set of questions to find your level.</p></section>;
  }

  if (phase === 'assessing') {
    return <section className="panel center"><Waiting label="Reading your answers…" /><p className="muted small">We are picking your level and building your first route.</p></section>;
  }

  if (phase === 'error') {
    return (
      <section className="panel center">
        <p className="error">{error}</p>
        <button className="primary" onClick={load}>Try again</button>
      </section>
    );
  }

  if (phase === 'result' && result) {
    const label = LEVEL_LABELS[result.level];
    const route = result.stages[0];
    return (
      <section className="panel">
        <div className="panel-head">
          <h2>Placement complete</h2>
          <span className="pill">{label.icon} {label.title}</span>
        </div>
        <p className="muted small">{label.note}</p>
        {result.summary && <p>{result.summary}</p>}
        {route && (
          <>
            <div className="rule"><strong>Your first route:</strong> {route.title}</div>
            {route.summary && <p className="muted small">{route.summary}</p>}
            {route.units && route.units.length > 0 && (
              <div className="path-units">
                {route.units.map((unit) => (
                  <div className="path-unit" key={unit.title}>
                    <strong>{unit.title}</strong>
                    <p className="muted small">{unit.goal}</p>
                    <p className="muted small">{unit.blocks.length} steps</p>
                  </div>
                ))}
              </div>
            )}
            <div className="learned-chips">
              {route.blocks.slice(0, 6).map((block) => (
                <span key={block.target} className="pill">{block.emoji} {block.target} — {block.english}</span>
              ))}
              {route.blocks.length > 6 && <span className="pill">+{route.blocks.length - 6} more</span>}
            </div>
          </>
        )}
        <button
          className="primary big"
          disabled={starting}
          onClick={async () => {
            setStarting(true);
            setError('');
            try {
              if (route) {
                await post('/api/lesson-set', { stageId: route.id, guidance: result.summary });
              }
              await onComplete(result.progress, result.stages);
            } catch (e) {
              setError((e as Error).message);
              setStarting(false);
            }
          }}
        >
          {starting ? <Waiting label="Preparing your first 16 lessons…" /> : error ? 'Retry lesson preparation' : 'Start learning'}
        </button>
        {error && <p className="error">{error}</p>}
      </section>
    );
  }

  if (!question) {
    return <section className="panel center"><p className="muted">No questions yet.</p><button onClick={load}>Try again</button></section>;
  }

  const selected = answers[question.id] ?? '';
  const canContinue = question.kind === 'type' ? typed.trim().length > 0 : selected.length > 0;
  const percent = Math.round((index / questions.length) * 100);

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Quick placement test</h2>
          <p className="muted small">A few questions to see what you already know. It is fine to skip.</p>
        </div>
        <span className="pill">{index + 1} / {questions.length}</span>
      </div>
      <div className="bar"><span style={{ width: `${percent}%` }} /></div>

      <div className="drill">
        <p className="prompt">{question.prompt}</p>
        {question.kind === 'choice' ? (
          <div className="choices">
            {question.choices.map((choice) => (
              <button
                key={choice}
                className={`choice${selected === choice ? ' selected' : ''}`}
                onClick={() => setAnswers((current) => ({ ...current, [question.id]: choice }))}
              >
                {choice}
              </button>
            ))}
          </div>
        ) : (
          <div className="row">
            <input
              className="grow"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && typed.trim()) next(); }}
              placeholder={languageInputPlaceholder(language)}
              dir={languageDefinition(language).direction}
              lang={language}
              autoFocus
            />
          </div>
        )}
        {question.hint && <p className="hint">{question.hint}</p>}
      </div>

      <div className="row">
        <button type="button" className="ghost" disabled={index === 0} onClick={() => setIndex(index - 1)}>Back</button>
        <span className="grow" />
        <button onClick={skip}>Not sure</button>
        <button className="primary" disabled={!canContinue} onClick={next}>
          {index + 1 === questions.length ? 'See my level' : 'Continue'}
        </button>
      </div>
      <p className="muted small">Answer in {languageName(language)}. Small spelling mistakes are fine.</p>
    </section>
  );
}
