'use client';

import { useState } from 'react';
import { post } from '@/lib/api';
import { CHECKPOINT_BASELINE_COUNT, CHECKPOINT_SNOOZE_OPTIONS, checkpointStatus } from '@/lib/checkpoint';
import { languageDefinition } from '@/lib/languages';
import { pathStatus } from '@/lib/path';
import type { Phrase, Progress, Stage } from '@/lib/types';
import { Library } from './Library';
import { PathPanel } from './PathPanel';

type Props = {
  progress: Progress;
  stages: Stage[];
  dueCount: number;
  onStart: () => void;
  onStartCheckpoint: () => void;
  onChoosePathway: () => void;
  onProgressChange: (progress: Progress) => void;
  onRefresh: () => Promise<unknown>;
  onRepeatLesson: (target: string) => void;
  onPracticeSet: (words: Phrase[]) => void;
};

export function Home({ progress, stages, dueCount, onStart, onStartCheckpoint, onChoosePathway, onProgressChange, onRefresh, onRepeatLesson, onPracticeSet }: Props) {
  const [error, setError] = useState('');
  const [checkpointError, setCheckpointError] = useState('');
  const [checkpointSkipOpen, setCheckpointSkipOpen] = useState(false);
  const [checkpointBusy, setCheckpointBusy] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [pathOpen, setPathOpen] = useState(false);
  const path = pathStatus(stages, progress.pieces);
  const focus = path.focus;
  const checkpoint = checkpointStatus(progress);

  async function skipCheckpoint(days: number) {
    setCheckpointBusy(true);
    setCheckpointError('');
    try {
      onProgressChange(await post<Progress>('/api/checkpoint', { action: 'skip', days }));
      setCheckpointSkipOpen(false);
    } catch (e) {
      setCheckpointError((e as Error).message);
    } finally {
      setCheckpointBusy(false);
    }
  }

  async function setStrict(strict: boolean) {
    setError('');
    try {
      onProgressChange(await post<Progress>('/api/progress', {
        action: 'settings',
        settings: { ...progress.settings, strict },
      }));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="home-page">
      {checkpoint.ready ? (
        <section className="panel home-hero checkpoint-callout" aria-label="Checkpoint">
          <div className="home-eyebrow">
            <span>Checkpoint</span>
            <span className="pill">{CHECKPOINT_BASELINE_COUNT} questions</span>
          </div>
          <div className="home-focus">
            <div className="home-focus-icon" aria-hidden="true">🎯</div>
            <div>
              <h2>Lessons refresher</h2>
              <p className="muted">
                Practice {CHECKPOINT_BASELINE_COUNT} saved words or phrases from memory. Up to 4 related follow-ups may be added if something looks shaky. Answers are revealed at the end.
              </p>
            </div>
          </div>
          <div className="home-start-row">
            <button className="primary big" onClick={onStartCheckpoint}>Start</button>
            <button
              className="ghost"
              onClick={() => { setCheckpointSkipOpen((open) => !open); setCheckpointError(''); }}
              disabled={checkpointBusy}
              aria-expanded={checkpointSkipOpen}
            >
              Skip for now
            </button>
          </div>
          {checkpointSkipOpen && (
            <div className="checkpoint-snooze" role="group" aria-label="Remind me again">
              <span className="muted small">Remind me again:</span>
              {CHECKPOINT_SNOOZE_OPTIONS.map((option) => (
                <button key={option.days} className="ghost" onClick={() => void skipCheckpoint(option.days)} disabled={checkpointBusy}>
                  {option.label}
                </button>
              ))}
            </div>
          )}
          {checkpointError && <p className="error small">{checkpointError}</p>}
        </section>
      ) : (
        <>
          {checkpoint.due && (
            <section className="panel checkpoint-callout waiting" aria-label="Checkpoint">
              <div className="checkpoint-callout-head">
                <div className="home-focus-icon" aria-hidden="true">🎯</div>
                <div>
                  <div className="checkpoint-callout-title">
                    <h2>Checkpoint waiting for words</h2>
                  </div>
                  <p className="muted small">Save {CHECKPOINT_BASELINE_COUNT} distinct words or phrases to start. You have {checkpoint.savedCount} so far.</p>
                </div>
              </div>
            </section>
          )}

          <section className="panel home-hero">
            <div className="home-eyebrow"><span>YOUR NEXT CONVERSATION</span><span className="casual-badge">{languageDefinition(progress.settings.targetLanguage).courseBadge}</span></div>
            <div className="home-focus">
              <div className="home-focus-icon" aria-hidden="true">💬</div>
              <div>
                <h2>{focus?.title ?? 'Choose a learning path'}</h2>
                <p className="muted">{focus?.goal ?? 'Pick a direction and build toward conversations you want to have.'}</p>
              </div>
            </div>

            {focus && (
              <>
                <div className="unit-progress-line">
                  <span>{focus.learned} of {focus.total} steps in this focus</span>
                  <span>{focus.total ? Math.round((focus.learned / focus.total) * 100) : 0}%</span>
                </div>
                <div className="xp-bar unit-progress"><span style={{ width: `${focus.total ? (focus.learned / focus.total) * 100 : 0}%` }} /></div>
                <div className="unit-steps">
                  {focus.blocks.slice(0, 4).map((target) => {
                    const block = path.current?.blocks.find((item) => item.target === target);
                    const done = progress.pieces.some((piece) => piece.target === target);
                    return <span className={`unit-step${done ? ' done' : ''}`} key={target}><strong className="target-text" lang={progress.settings.targetLanguage}>{done ? '✓' : '·'} {target}</strong><small>{block?.english}</small></span>;
                  })}
                  {focus.blocks.length > 4 && <span className="unit-step more">+{focus.blocks.length - 4} more</span>}
                </div>
                {path.next && (
                  <div className="next-block">
                    <span className="next-block-label">NEXT STEP</span>
                    <strong className="target-text" lang={progress.settings.targetLanguage}>{path.next.target}</strong>
                    <span className="muted">{path.next.english}</span>
                  </div>
                )}
              </>
            )}

            <div className="home-start-row">
              <button className="primary big" onClick={path.complete ? onChoosePathway : onStart}>
                {path.complete ? 'Choose next pathway' : 'Start today\'s practice'}
              </button>
              <span className="muted small">{dueCount ? `${dueCount} review${dueCount === 1 ? '' : 's'} + ` : ''}about 15 minutes</span>
            </div>
            {error && <p className="error">{error}</p>}
          </section>
        </>
      )}

      <section className="home-dashboard" aria-label="Your learning progress">
        <div className="home-stat"><span className="home-stat-icon">🔥</span><strong>{progress.streak}</strong><span className="muted small">practice streak</span></div>
        <div className="home-stat"><span className="home-stat-icon">🔁</span><strong>{dueCount}</strong><span className="muted small">reviews due</span></div>
        <div className="home-stat"><span className="home-stat-icon">🧠</span><strong>{progress.deck.length}</strong><span className="muted small">saved phrases</span></div>
      </section>

      <div className="home-actions">
        <button className="big-secondary" onClick={() => setPathOpen(true)}>🗺️ View learning path</button>
        <button className="big-secondary" onClick={() => setLibraryOpen(true)}>📚 My library</button>
      </div>

      <section className="home-preferences">
        <label className="switch-row">
          <input type="checkbox" checked={progress.settings.strict} onChange={(e) => setStrict(e.target.checked)} />
          <span><strong>Challenge mode</strong><span className="muted small"> Hide hints and picture clues; make reviews typing-only.</span></span>
        </label>
      </section>

      {pathOpen && <PathPanel stages={stages} progress={progress} onChanged={onRefresh} onRepeat={onRepeatLesson} onPracticeSet={onPracticeSet} onClose={() => setPathOpen(false)} />}
      {libraryOpen && <Library progress={progress} onClose={() => setLibraryOpen(false)} onPracticeSet={onPracticeSet} />}
    </div>
  );
}
