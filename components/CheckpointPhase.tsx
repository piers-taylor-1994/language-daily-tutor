'use client';

import { useEffect, useRef, useState } from 'react';
import { post } from '@/lib/api';
import { CHECKPOINT_BASELINE_COUNT, CHECKPOINT_MAX_FOLLOW_UPS } from '@/lib/checkpoint';
import { checkDrillAnswer } from '@/lib/check';
import type { LanguageCode } from '@/lib/languages';
import { buildPracticeSet } from '@/lib/practice';
import type {
  Checkpoint,
  CheckpointAnswer,
  CheckpointDrill,
  CheckpointWeakBatch,
  Phrase,
  PracticeSet,
  Progress,
} from '@/lib/types';
import { DrillView } from './DrillView';
import { SpeakButton } from './Speak';
import { Waiting } from './Waiting';

type Stage = 'loading' | 'running' | 'results' | 'error';
type FollowUpResponse = { drill: CheckpointDrill | null; word?: Phrase };
type CompleteResponse = { progress: Progress; weakBatches: CheckpointWeakBatch[] };

type Props = {
  language: LanguageCode;
  strict: boolean;
  onProgressChange: (progress: Progress) => void;
  onPracticeSet: (set: PracticeSet) => void;
  onDone: () => void;
};

export function CheckpointPhase({ language, strict, onProgressChange, onPracticeSet, onDone }: Props) {
  const [stage, setStage] = useState<Stage>('loading');
  const [error, setError] = useState('');
  const [drills, setDrills] = useState<CheckpointDrill[]>([]);
  const [answers, setAnswers] = useState<CheckpointAnswer[]>([]);
  const [followUpsAsked, setFollowUpsAsked] = useState(0);
  const [wordsByTarget, setWordsByTarget] = useState<Record<string, Phrase>>({});
  const [checking, setChecking] = useState(false);
  const [loadingNext, setLoadingNext] = useState(false);
  const [completeSaving, setCompleteSaving] = useState(false);
  const [completeError, setCompleteError] = useState('');
  const [weakBatches, setWeakBatches] = useState<CheckpointWeakBatch[]>([]);
  const [followUpNotice, setFollowUpNotice] = useState('');
  const started = useRef(false);
  const current = drills[0];

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    post<Checkpoint>('/api/checkpoint', { action: 'start' })
      .then((data) => {
        if (!data.drills.length) throw new Error('Could not build a checkpoint.');
        const words: Record<string, Phrase> = {};
        for (const word of data.words) words[word.target] = word;
        setWordsByTarget(words);
        setDrills(data.drills);
        setStage('running');
      })
      .catch((e) => {
        setError((e as Error).message);
        setStage('error');
      });
  }, []);

  async function saveCompletion(list: CheckpointAnswer[]) {
    setCompleteSaving(true);
    setCompleteError('');
    try {
      const result = await post<CompleteResponse>('/api/checkpoint', { action: 'complete', answers: list });
      onProgressChange(result.progress);
      setWeakBatches(result.weakBatches ?? []);
    } catch (e) {
      setCompleteError((e as Error).message);
    } finally {
      setCompleteSaving(false);
    }
  }

  async function continueAfterGroup(allAnswers: CheckpointAnswer[], askedSoFar: number) {
    setLoadingNext(true);
    setChecking(false);
    try {
      if (askedSoFar < CHECKPOINT_MAX_FOLLOW_UPS) {
        const result = await post<FollowUpResponse>('/api/checkpoint', { action: 'follow-up', answers: allAnswers });
        if (result.word) {
          const word = result.word;
          setWordsByTarget((currentWords) => ({ ...currentWords, [word.target]: word }));
        }
        if (result.drill) {
          setDrills([result.drill]);
          setFollowUpsAsked(askedSoFar + 1);
          return;
        }
      }
    } catch (e) {
      setFollowUpNotice('Related follow-ups could not be loaded, so here are your baseline results.');
    } finally {
      setLoadingNext(false);
    }
    setStage('results');
    void saveCompletion(allAnswers);
  }

  async function submit(guess: string) {
    if (!current || checking || loadingNext || stage !== 'running') return;
    setChecking(true);
    let ok = false;
    try {
      const result = await checkDrillAnswer(current, guess, language);
      ok = result.ok;
    } catch {
      ok = false;
    }
    const record: CheckpointAnswer = { target: current.wordTarget, ok, phase: current.phase };
    const nextAnswers = [...answers, record];
    setAnswers(nextAnswers);
    const rest = drills.slice(1);
    if (rest.length) {
      setDrills(rest);
      setChecking(false);
      return;
    }
    if (current.phase === 'baseline') {
      await continueAfterGroup(nextAnswers, 0);
      return;
    }
    await continueAfterGroup(nextAnswers, followUpsAsked);
  }

  const baselineAnswers = answers.filter((answer) => answer.phase === 'baseline');
  const followUpAnswers = answers.filter((answer) => answer.phase === 'follow-up');
  const baselineCorrect = baselineAnswers.filter((answer) => answer.ok).length;
  const followUpCorrect = followUpAnswers.filter((answer) => answer.ok).length;
  const baselineRatio = baselineAnswers.length ? baselineCorrect / baselineAnswers.length : 0;
  const stars = baselineRatio >= 0.8 ? 3 : baselineRatio >= 0.5 ? 2 : 1;
  const missedTargets = [...new Set(answers.filter((answer) => !answer.ok).map((answer) => answer.target))];
  const missedWords = missedTargets
    .map((target) => wordsByTarget[target])
    .filter((word): word is Phrase => Boolean(word));
  const allTestedWords = Object.values(wordsByTarget);
  const progressPercent = Math.min(100, Math.round((baselineAnswers.length / CHECKPOINT_BASELINE_COUNT) * 100));

  function startCatchUp() {
    const nextDrills = buildPracticeSet(missedWords, language, 0, allTestedWords);
    if (!nextDrills.length) {
      setCompleteError('Could not build catch-up practice.');
      return;
    }
    onPracticeSet({ words: missedWords, drills: nextDrills });
  }

  if (stage === 'error') {
    return (
      <section className="panel">
        <p className="error">{error}</p>
        <button className="primary" onClick={onDone}>Back home</button>
      </section>
    );
  }

  if (stage === 'loading') {
    return <section className="panel"><Waiting label="Preparing your checkpoint…" /></section>;
  }

  if (stage === 'running' && !current) {
    return <section className="panel"><Waiting label="Choosing related follow-ups…" /></section>;
  }

  if (stage === 'results') {
    return (
      <section className="panel checkpoint-results">
        <div className="panel-head">
          <div>
            <h2>Checkpoint complete!</h2>
            <p className="muted small">Hard recall from your saved words and phrases.</p>
          </div>
        </div>
        <div className="stars">
          {'★'.repeat(stars)}<span className="off">{'★'.repeat(3 - stars)}</span>
        </div>
        <div className="checkpoint-score">
          <span className="muted small">Baseline score</span>
          <strong>{baselineCorrect}/{baselineAnswers.length}</strong>
          <span className="muted">{Math.round(baselineRatio * 100)}%</span>
        </div>
        {followUpAnswers.length > 0 && (
          <p className="checkpoint-followup-score">
            Related follow-ups: <strong>{followUpCorrect}/{followUpAnswers.length}</strong> correct
          </p>
        )}
        {followUpNotice && <p className="muted small">{followUpNotice}</p>}
        {completeError && (
          <div className="feedback bad">
            <p className="error">{completeError}</p>
            <button className="ghost" onClick={() => void saveCompletion(answers)} disabled={completeSaving}>
              {completeSaving ? 'Saving…' : 'Retry saving'}
            </button>
          </div>
        )}
        {completeSaving && !completeError && <p className="muted small">Saving checkpoint…</p>}

        {weakBatches.length > 0 && (
          <div className="checkpoint-weak">
            <h3>Possible weak batches</h3>
            <p className="muted small">More than one miss came from the same lesson batch.</p>
            <ul className="word-list">
              {weakBatches.map((batch) => (
                <li key={batch.id} className="word-row">
                  <div className="word-emoji" aria-hidden="true">🧩</div>
                  <div className="word-body">
                    <div className="word-top">
                      <strong>{batch.label}</strong>
                      <span className="stage relearn">{batch.missed.length} missed</span>
                    </div>
                    <div className="muted small">{batch.missed.length} of {batch.attempted} checked answers missed</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="checkpoint-review">
          <h3>{missedWords.length ? 'Worth another look' : 'Everything stuck!'}</h3>
          {missedWords.length ? (
            <ul className="word-list">
              {missedWords.map((word) => (
                <li key={word.target} className="word-row">
                  <div className="word-emoji">{word.emoji || '✨'}</div>
                  <div className="word-body">
                    <div className="word-top">
                      <strong className="target-text" lang={language}>{word.target}</strong>
                      {word.romanization && <span className="muted small">{word.romanization}</span>}
                      <span className="muted small">{word.english}</span>
                    </div>
                  </div>
                  <SpeakButton text={word.target} language={language} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">You got every question right.</p>
          )}
        </div>

        <div className="row">
          {missedWords.length > 0 && (
            <button className="primary big" onClick={startCatchUp} disabled={completeSaving}>Practice missed items ({missedWords.length})</button>
          )}
          <button className={missedWords.length ? 'ghost' : 'primary big'} onClick={onDone} disabled={completeSaving}>Done</button>
        </div>
        {missedWords.length > 0 && (
          <p className="muted small">Catch-up practice is XP-free and does not change your review schedule.</p>
        )}
      </section>
    );
  }

  if (!current) return null;

  return (
    <section className="panel checkpoint-question">
      <div className="panel-head">
        <h2>{current.phase === 'baseline' ? 'Checkpoint' : 'Related follow-up'}</h2>
        <span className="pill">
          {current.phase === 'baseline'
            ? `Question ${baselineAnswers.length + 1} of ${CHECKPOINT_BASELINE_COUNT}`
            : `Follow-up ${followUpsAsked}`}
        </span>
      </div>
      <div className="bar"><span style={{ width: `${progressPercent}%` }} /></div>
      <p className="muted small">
        {current.phase === 'baseline'
          ? 'Type each answer from memory. Answers are revealed at the end.'
          : 'Related to something you missed. Answers are still revealed at the end.'}
      </p>
      <DrillView
        key={`${answers.length}-${current.wordTarget}-${current.phase}`}
        drill={current}
        kind={current.kind}
        strict={strict}
        locked={checking || loadingNext}
        checking={checking}
        language={language}
        onSubmit={(guess) => void submit(guess)}
      />
    </section>
  );
}
