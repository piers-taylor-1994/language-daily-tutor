import type { Block, BlockKind, LearningUnit, LessonMode, Progress, Stage } from './types';

// Pure helpers for the learning path. Safe to import from client and server code.
export const BLOCK_KINDS: BlockKind[] = ['pronoun', 'noun', 'word', 'stem', 'verb', 'particle', 'form'];

// Puzzles start once this many blocks are learned, so there are enough pieces for a real sentence.
const MIN_BLOCKS_FOR_PUZZLE = 4;

const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

// Keeps valid blocks in order. Drops duplicates, and anything whose Korean is in `exclude`.
export function cleanBlocks(raw: unknown, exclude: Set<string> = new Set()): Block[] {
  const seen = new Set<string>(exclude);
  return (Array.isArray(raw) ? raw : [])
    .map((item: any): Block => ({
      korean: str(item?.korean),
      english: str(item?.english),
      romanization: str(item?.romanization) || undefined,
      kind: BLOCK_KINDS.includes(item?.kind) ? item.kind : 'word',
      emoji: str(item?.emoji) || undefined,
      mnemonic: str(item?.mnemonic) || undefined,
    }))
    .filter((block) => block.korean && block.english && !seen.has(block.korean) && seen.add(block.korean))
    .slice(0, 20);
}

// Stages the learner has not abandoned. Abandoned stages keep their history but are not taught.
export function activeStages(stages: Stage[]): Stage[] {
  return stages.filter((stage) => !stage.abandoned);
}

export function allBlocks(stages: Stage[]): Block[] {
  return stages.flatMap((stage) => stage.blocks);
}

export function nextBlock(stages: Stage[], pieces: { korean: string }[]): Block | undefined {
  const learned = new Set(pieces.map((piece) => piece.korean));
  return activeStages(stages).flatMap((stage) => stage.blocks).find((block) => !learned.has(block.korean));
}

// Where the learner is on the path.
// complete = every active block is learned, so the AI should offer the next routes.
export function pathStatus(stages: Stage[], pieces: { korean: string }[]) {
  const learned = new Set(pieces.map((piece) => piece.korean));
  const active = activeStages(stages);
  const current = active.find((stage) => stage.blocks.some((block) => !learned.has(block.korean))) ?? active.at(-1) ?? null;
  const next = current?.blocks.find((block) => !learned.has(block.korean));
  const unit = current?.units?.find((item) => item.blocks.includes(next?.korean ?? ''));
  const unitBlocks = unit?.blocks.filter((korean) => current?.blocks.some((block) => block.korean === korean)) ?? [];
  const focus: LearningUnit & { learned: number; total: number; next?: Block } | null = current
    ? {
        title: unit?.title ?? current.title,
        goal: unit?.goal ?? current.summary,
        blocks: unitBlocks.length ? unitBlocks : current.blocks.map((block) => block.korean),
        learned: (unitBlocks.length ? unitBlocks : current.blocks.map((block) => block.korean)).filter((korean) => learned.has(korean)).length,
        total: unitBlocks.length || current.blocks.length,
        next,
      }
    : null;
  const blocks = active.flatMap((stage) => stage.blocks);
  return {
    current,
    currentLearned: current ? current.blocks.filter((block) => learned.has(block.korean)).length : 0,
    currentTotal: current?.blocks.length ?? 0,
    complete: blocks.length > 0 && blocks.every((block) => learned.has(block.korean)),
    next,
    focus,
  };
}

// Always teach the next unlearned route block before offering a puzzle.
// Once every active route block is learned, lessons combine known blocks.
// Returns null when there are no blocks at all.
export function planLesson(stages: Stage[], progress: Progress): { mode: LessonMode; block?: Block; unit?: LearningUnit; step?: number; total?: number } | null {
  if (allBlocks(activeStages(stages)).length === 0) return null;
  const block = nextBlock(stages, progress.pieces);
  if (block) {
    const stage = activeStages(stages).find((item) => item.blocks.some((candidate) => candidate.korean === block.korean));
    const unit = stage?.units?.find((item) => item.blocks.includes(block.korean));
    if (!unit) return { mode: 'intro', block };
    const unitBlocks = unit.blocks.filter((korean) => stage?.blocks.some((candidate) => candidate.korean === korean));
    return { mode: 'intro', block, unit, step: unitBlocks.indexOf(block.korean) + 1, total: unitBlocks.length };
  }
  return progress.pieces.length >= MIN_BLOCKS_FOR_PUZZLE ? { mode: 'puzzle' } : null;
}
