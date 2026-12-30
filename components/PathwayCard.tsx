'use client';

import type { LanguageCode } from '@/lib/languages';
import type { Block, PathwayOption } from '@/lib/types';
import { Waiting } from './Waiting';

type Props = {
  pathway: PathwayOption;
  index: number;
  language: LanguageCode;
  onStart?: () => void;
  starting?: boolean;
};

export function PathwayCard({ pathway, index, language, onStart, starting }: Props) {
  const byTarget = new Map(pathway.blocks.map((block) => [block.target, block]));
  const accent = `accent-${(index % 3) + 1}`;

  return (
    <article className={`pathway-card ${accent}`}>
      <span className="pathway-theme">
        <span aria-hidden="true">{pathway.emoji}</span>
        {pathway.theme}
      </span>
      <div>
        <h3>{pathway.title}</h3>
        <p className="pathway-summary">{pathway.summary}</p>
      </div>

      <div className="pathway-track" aria-label="Route units">
        {pathway.units.map((unit) => (
          <div className="pathway-stop" key={unit.title} title={unit.goal}>
            <span className="pathway-stop-icon" aria-hidden="true">{unit.emoji}</span>
            <div className="pathway-stop-body">
              <strong>{unit.title}</strong>
              <small>{unit.blocks.length} lessons</small>
            </div>
          </div>
        ))}
      </div>

      <div className="pathway-examples">
        <span className="pathway-section-label">Example lessons</span>
        {pathway.examples.map((example) => (
          <div className="pathway-example" key={example.blockTarget}>
            <span className="pathway-example-emoji" aria-hidden="true">{example.emoji || '💬'}</span>
            <div className="pathway-example-body">
              <strong>{example.title}</strong>
              <span className="target-text" lang={language}>{example.target}</span>
              <small>{example.english}</small>
              <small className="muted">{example.goal}</small>
            </div>
          </div>
        ))}
      </div>

      <details className="pathway-all">
        <summary>See all {pathway.blocks.length} lessons</summary>
        {pathway.units.map((unit) => {
          const unitBlocks = unit.blocks.map((target) => byTarget.get(target)).filter((block): block is Block => !!block);
          return (
            <div className="pathway-all-unit" key={unit.title}>
              <strong>{unit.emoji} {unit.title}</strong>
              {unitBlocks.map((block) => (
                <span key={block.target}>
                  <span className="target-text" lang={language}>{block.target}</span> — {block.english}
                </span>
              ))}
            </div>
          );
        })}
      </details>

      <button className="primary" onClick={onStart} disabled={!onStart || starting}>
        {starting ? <Waiting label="Preparing your 16 lessons…" /> : 'Start this path'}
      </button>
    </article>
  );
}
