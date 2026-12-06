import type { Block, BlockKind, LearningUnit, LessonMode, Progress, Stage } from './types';
import { str, targetText } from './validate';

// Pure helpers for the learning path. Safe to import from client and server code.
export const BLOCK_KINDS: BlockKind[] = ['pronoun', 'noun', 'word', 'stem', 'verb', 'particle', 'form'];

// Puzzles start once this many blocks are learned, so there are enough pieces for a real sentence.
const MIN_BLOCKS_FOR_PUZZLE = 4;

// Keeps valid blocks in order. Drops duplicates, and anything whose target text is in `exclude`.
export function cleanBlocks(raw: unknown, exclude: Set<string> = new Set()): Block[] {
  const seen = new Set<string>(exclude);
  return (Array.isArray(raw) ? raw : [])
    .map((item: any): Block => ({
      target: targetText(item),
      english: str(item?.english),
      romanization: str(item?.romanization) || undefined,
      kind: BLOCK_KINDS.includes(item?.kind) ? item.kind : 'word',
      emoji: str(item?.emoji) || undefined,
      mnemonic: str(item?.mnemonic) || undefined,
    }))
    .filter((block) => block.target && block.english && !seen.has(block.target) && seen.add(block.target))
    .slice(0, 20);
}

// Stages the learner has not abandoned. Abandoned stages keep their history but are not taught.
export function activeStages(stages: Stage[]): Stage[] {
  return stages.filter((stage) => !stage.abandoned);
}

export function allBlocks(stages: Stage[]): Block[] {
  return stages.flatMap((stage) => stage.blocks);
}

export function nextBlock(stages: Stage[], pieces: { target: string }[]): Block | undefined {
  const learned = new Set(pieces.map((piece) => piece.target));
  return activeStages(stages).flatMap((stage) => stage.blocks).find((block) => !learned.has(block.target));
}

// Where the learner is on the path.
// complete = every active block is learned, so the AI should offer the next routes.
export function pathStatus(stages: Stage[], pieces: { target: string }[]) {
  const learned = new Set(pieces.map((piece) => piece.target));
  const active = activeStages(stages);
  const current = active.find((stage) => stage.blocks.some((block) => !learned.has(block.target))) ?? active.at(-1) ?? null;
  const next = current?.blocks.find((block) => !learned.has(block.target));
  const unit = current?.units?.find((item) => item.blocks.includes(next?.target ?? ''));
  const unitBlocks = unit?.blocks.filter((target) => current?.blocks.some((block) => block.target === target)) ?? [];
  const focus: LearningUnit & { learned: number; total: number; next?: Block } | null = current
    ? {
        title: unit?.title ?? current.title,
        goal: unit?.goal ?? current.summary,
        blocks: unitBlocks.length ? unitBlocks : current.blocks.map((block) => block.target),
        learned: (unitBlocks.length ? unitBlocks : current.blocks.map((block) => block.target)).filter((target) => learned.has(target)).length,
        total: unitBlocks.length || current.blocks.length,
        next,
      }
    : null;
  const blocks = active.flatMap((stage) => stage.blocks);
  return {
    current,
    currentLearned: current ? current.blocks.filter((block) => learned.has(block.target)).length : 0,
    currentTotal: current?.blocks.length ?? 0,
    complete: blocks.length > 0 && blocks.every((block) => learned.has(block.target)),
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
    const stage = activeStages(stages).find((item) => item.blocks.some((candidate) => candidate.target === block.target));
    const unit = stage?.units?.find((item) => item.blocks.includes(block.target));
    if (!unit) return { mode: 'intro', block };
    const unitBlocks = unit.blocks.filter((target) => stage?.blocks.some((candidate) => candidate.target === target));
    return { mode: 'intro', block, unit, step: unitBlocks.indexOf(block.target) + 1, total: unitBlocks.length };
  }
  return progress.pieces.length >= MIN_BLOCKS_FOR_PUZZLE ? { mode: 'puzzle' } : null;
}
