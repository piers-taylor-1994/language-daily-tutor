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

function exampleBlocks(pathway: PathwayOption): Block[] {
  const byTarget = new Map(pathway.blocks.map((block) => [block.target, block]));
  const examples: Block[] = [];
  for (const unit of pathway.units.slice(0, 3)) {
    const block = unit.blocks.map((target) => byTarget.get(target)).find(Boolean);
    if (block && !examples.some((item) => item.target === block.target)) examples.push(block);
  }
  for (const block of pathway.blocks) {
    if (examples.length >= 3) break;
    if (!examples.some((item) => item.target === block.target)) examples.push(block);
  }
  return examples.slice(0, 3);
}

export function PathwayCard({ pathway, index, language, onStart, starting }: Props) {
  const examples = exampleBlocks(pathway);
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
        {examples.map((block) => (
          <div className="pathway-example" key={block.target}>
            <span className="pathway-example-emoji" aria-hidden="true">{block.emoji || '🧱'}</span>
            <div className="pathway-example-body">
              <strong className="target-text" lang={language}>{block.target}</strong>
              <small>{block.english}</small>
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
        {starting ? <Waiting label="Saving…" /> : 'Start this path'}
      </button>
    </article>
  );
}
