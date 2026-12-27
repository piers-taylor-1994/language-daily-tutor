'use client';

import { useState } from 'react';
import { post } from '@/lib/api';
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
  onChoosePathway: () => void;
  onProgressChange: (progress: Progress) => void;
  onRefresh: () => Promise<unknown>;
  onRepeatLesson: (target: string) => void;
  onPracticeSet: (words: Phrase[]) => void;
};

export function Home({ progress, stages, dueCount, onStart, onChoosePathway, onProgressChange, onRefresh, onRepeatLesson, onPracticeSet }: Props) {
  const [error, setError] = useState('');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [pathOpen, setPathOpen] = useState(false);
  const path = pathStatus(stages, progress.pieces);
  const focus = path.focus;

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
            {path.complete ? 'Choose next pathway' : 'Start today&apos;s practice'}
          </button>
          <span className="muted small">{dueCount ? `${dueCount} review${dueCount === 1 ? '' : 's'} + ` : ''}about 15 minutes</span>
        </div>
        {error && <p className="error">{error}</p>}
      </section>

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
