'use client';

import type { LanguageCode } from '@/lib/languages';
import type { PathwayOption } from '@/lib/types';
import { PathwayCard } from './PathwayCard';
import { Waiting } from './Waiting';

type Props = {
  language: LanguageCode;
  routeTitle: string;
  learnedCount: number;
  dueCount: number;
  pathways: PathwayOption[] | null;
  loading?: boolean;
  error?: string;
  request: string;
  onRequestChange: (value: string) => void;
  onGenerate: () => void;
  onStart?: (pathway: PathwayOption) => void;
  retryPathway?: PathwayOption | null;
  startingId?: string | null;
  onPractise?: () => void;
};

export function NextPathways({
  language,
  routeTitle,
  learnedCount,
  dueCount,
  pathways,
  loading = false,
  error = '',
  request,
  onRequestChange,
  onGenerate,
  onStart,
  retryPathway = null,
  startingId = null,
  onPractise,
}: Props) {
  const hasPathways = !!pathways && pathways.length > 0;

  return (
    <div className="pathway-screen">
      <section className="panel home-hero pathway-hero">
        <div className="home-eyebrow">
          <span>ROUTE COMPLETE</span>
          <span className="casual-badge">🎉 All lessons learned</span>
        </div>
        <div className="home-focus">
          <div className="home-focus-icon" aria-hidden="true">🏁</div>
          <div>
            <h2>You finished “{routeTitle}”</h2>
            <p className="muted">
              You've learned all {learnedCount} building blocks in this route. There are no more new lessons here —
              your reviews, saved words, and repeat lessons are still yours.
            </p>
          </div>
        </div>
        <div className="pathway-actions">
          <button className="big-secondary" onClick={onPractise} disabled={!onPractise}>Practise with reviews &amp; puzzles</button>
          <span className="muted small">
            {dueCount ? `${dueCount} review${dueCount === 1 ? '' : 's'} due` : 'No reviews due'}
          </span>
        </div>
      </section>

      <section className="panel pathway-generate">
        <div>
          <h3>What's next?</h3>
          <p className="muted small">
            Pick a new pathway. Each one has 16 lessons across 4 units, built from what you already know.
          </p>
        </div>
        <div className="row">
          <input
            className="grow"
            placeholder="Want a particular theme? (optional, e.g. travel, making friends)"
            value={request}
            onChange={(e) => onRequestChange(e.target.value)}
            maxLength={300}
            disabled={loading}
          />
          <button className="primary" onClick={onGenerate} disabled={loading}>
            {loading ? <Waiting label="Thinking…" /> : hasPathways ? '↻ Build 3 new ideas' : '✨ Build 3 pathways'}
          </button>
        </div>
      </section>

      {error && (
        <section className="panel center">
          <p className="error">{error}</p>
          <button
            className="primary"
            onClick={() => retryPathway && onStart ? onStart(retryPathway) : onGenerate()}
          >
            {retryPathway ? 'Retry lesson preparation' : 'Try again'}
          </button>
        </section>
      )}

      {loading && (
        <>
          <p className="muted small pathway-loading">
            <Waiting label="Reading what you've learned and planning your next steps…" />
          </p>
          <div className="pathway-grid" aria-hidden="true">
            {[0, 1, 2].map((index) => (
              <div className={`pathway-card pathway-skeleton accent-${index + 1}`} key={index}>
                <div className="skeleton-line short" />
                <div className="skeleton-line medium" />
                <div className="skeleton-line" />
                <div className="skeleton-block" />
                <div className="skeleton-line medium" />
                <div className="skeleton-line" />
              </div>
            ))}
          </div>
        </>
      )}

      {!loading && hasPathways && (
        <div className="pathway-grid">
          {pathways.map((pathway, index) => (
            <PathwayCard
              key={pathway.id}
              pathway={pathway}
              index={index}
              language={language}
              onStart={onStart ? () => onStart(pathway) : undefined}
              starting={startingId === pathway.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}
