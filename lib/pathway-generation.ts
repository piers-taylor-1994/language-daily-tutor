import { nextPathwaysPrompt, nextPathwaysRetryPrompt, learnerProfile } from './ai-prompts';
import { askJson } from './openai';
import { allBlocks, activeStages, BLOCK_KINDS, cleanBlocks, pathStatus } from './path';
import { dueCards } from './srs';
import type { Block, PathwayLessonPreview, PathwayOption, PathwayUnit, Progress, Stage } from './types';
import { hasTargetScript, languageDefinition } from './languages';

export type PathwayGenerationResult = {
  language: Progress['settings']['targetLanguage'];
  routeTitle: string;
  learnedCount: number;
  dueCount: number;
  pathways: PathwayOption[];
};

const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const short = (value: unknown, maxLength = 220): string => str(value).slice(0, maxLength);

function cleanPathwayUnits(raw: unknown, blocks: Block[]): PathwayUnit[] | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null;

  const blockTargets = new Set(blocks.map((block) => block.target));
  const assigned = new Set<string>();
  const units = raw.map((item: any): PathwayUnit | null => {
    const requested = Array.isArray(item?.blocks) ? item.blocks.map(str) : [];
    const unitBlocks = requested.filter((target: string) => blockTargets.has(target) && !assigned.has(target));
    unitBlocks.forEach((target: string) => assigned.add(target));
    if (unitBlocks.length !== 4) return null;
    const title = str(item?.title);
    const goal = str(item?.goal);
    if (!title || !goal) return null;
    return { emoji: str(item?.emoji) || '✨', title, goal, blocks: unitBlocks };
  });

  if (units.some((unit) => !unit) || assigned.size !== blocks.length) return null;
  return units as PathwayUnit[];
}

function cleanLessonPreviews(raw: unknown, blocks: Block[], language: Progress['settings']['targetLanguage']): PathwayLessonPreview[] | null {
  if (!Array.isArray(raw) || raw.length !== 3) return null;
  const targets = new Set(blocks.map((block) => block.target));
  const usedBlocks = new Set<string>();
  const latinScript = languageDefinition(language).script.toLowerCase().includes('latin');
  const examples = raw.slice(0, 3).map((item: any): PathwayLessonPreview | null => {
    const blockTarget = str(item?.blockTarget);
    const title = short(item?.title, 90);
    const target = short(item?.target, 140);
    const english = short(item?.english, 140);
    const goal = short(item?.goal, 160);
    if (!targets.has(blockTarget) || usedBlocks.has(blockTarget) || !title || !target || !english || !goal) return null;
    if (!hasTargetScript(target, language) || (!latinScript && hasTargetScript(english, language))) return null;
    usedBlocks.add(blockTarget);
    return { blockTarget, title, target, english, goal, emoji: str(item?.emoji) || '💬' };
  });
  if (examples.length !== 3 || examples.some((example) => !example)) return null;
  return examples as PathwayLessonPreview[];
}

function cleanPathway(raw: any, index: number, language: Progress['settings']['targetLanguage'], taken: Set<string>): PathwayOption | null {
  const title = str(raw?.title);
  const summary = str(raw?.summary);
  const blocks = cleanBlocks(Array.isArray(raw?.blocks) ? raw.blocks : [], taken)
    .filter((block) => hasTargetScript(block.target, language));
  const units = cleanPathwayUnits(raw?.units, blocks);
  const examples = cleanLessonPreviews(raw?.examples, blocks, language);

  if (!title || !summary || blocks.length !== 16 || !units || !examples) return null;
  if (new Set(blocks.map((block) => block.target)).size !== blocks.length) return null;

  return {
    id: `generated-pathway-${index + 1}`,
    theme: str(raw?.theme) || title,
    emoji: str(raw?.emoji) || '✨',
    title,
    summary,
    units,
    blocks,
    examples,
  };
}

function pathwayValidationIssue(raw: unknown, index: number, language: Progress['settings']['targetLanguage'], taken: Set<string>): string {
  const item = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const blocks = cleanBlocks(Array.isArray(item.blocks) ? item.blocks : [], taken)
    .filter((block) => hasTargetScript(block.target, language));
  const issues: string[] = [];

  if (!str(item.title)) issues.push('it needs a title');
  if (!str(item.summary)) issues.push('it needs a one-sentence summary');
  if (blocks.length !== 16) issues.push(`it has ${blocks.length} valid new blocks instead of 16`);
  if (!cleanLessonPreviews(item.examples, blocks, language)) issues.push('it needs exactly 3 valid compact lesson previews tied to distinct blocks in the route');
  if (!Array.isArray(item.units) || item.units.length !== 4) {
    issues.push('it needs exactly 4 units');
  } else if (!cleanPathwayUnits(item.units, blocks)) {
    issues.push('its 4 units must each contain 4 distinct exact block targets, assigning all 16 blocks once');
  }

  return `Pathway ${index + 1}: ${issues.join('; ') || 'it did not match the required structure'}.`;
}

function validatePathways(raw: unknown, language: Progress['settings']['targetLanguage'], taken: Set<string>) {
  const items = Array.isArray(raw) ? raw : [];
  const pathways = items.slice(0, 3)
    .map((item, index) => cleanPathway(item, index, language, taken))
    .filter((pathway): pathway is PathwayOption => pathway !== null);
  const issues: string[] = [];

  if (!Array.isArray(raw)) issues.push('The top-level pathways field must be an array.');
  else if (items.length < 3) issues.push(`Return exactly 3 complete options; only ${items.length} were returned.`);

  items.slice(0, 3).forEach((item, index) => {
    if (!cleanPathway(item, index, language, taken)) {
      issues.push(pathwayValidationIssue(item, index, language, taken));
    }
  });

  return { pathways, issues };
}

export async function generatePathways(
  progress: Progress,
  stages: Stage[],
  request: string,
  simulateCompletion = false,
): Promise<PathwayGenerationResult> {
  const status = pathStatus(stages, progress.pieces);
  const language = progress.settings.targetLanguage;
  const known = new Map<string, Block>(progress.pieces.map((piece) => [piece.target, piece]));

  // The preview simulates completion in memory only. These blocks become known
  // to the prompt but are never added to the learner's saved progress.
  if (simulateCompletion) {
    for (const block of activeStages(stages).flatMap((stage) => stage.blocks)) {
      if (!known.has(block.target)) known.set(block.target, block);
    }
  }

  const sessions = progress.sessions
    .filter((session) => (session.targetLanguage ?? language) === language)
    .slice(-8)
    .map((session) => ({
      title: short(session.patternTitle, 100),
      target: short(session.patternTarget, 100),
      result: `${session.drillsCorrect}/${session.drillsTotal} drills correct`,
      wentWell: short(session.summary?.wentWell),
      toFix: short(session.summary?.toFix),
    }));

  const prompt = nextPathwaysPrompt({
    language,
    profile: learnerProfile(progress.settings),
    request: request.slice(0, 300),
    knownBlocks: [...known.values()].map((piece) => `${piece.target} = ${piece.english} (${piece.kind})`),
    savedPhrases: progress.deck.slice(-50).map((card) => `${card.target} = ${card.english}`),
    recentSessions: sessions,
    taken: [...new Set(allBlocks(stages).map((block) => block.target))],
    routes: stages.map((stage) => stage.title),
    blockKinds: BLOCK_KINDS,
  });

  const taken = new Set(allBlocks(stages).map((block) => block.target));
  let result = validatePathways((await askJson<{ pathways?: unknown }>(prompt)).pathways, language, taken);
  if (result.issues.length) {
    const retry = nextPathwaysRetryPrompt(prompt, result.issues.join(' '));
    result = validatePathways((await askJson<{ pathways?: unknown }>(retry)).pathways, language, taken);
  }
  if (result.issues.length || result.pathways.length !== 3) {
    throw new Error(`The pathways were incomplete after a corrective retry: ${result.issues.join(' ')}`);
  }

  return {
    language,
    routeTitle: status.current?.title ?? 'Your learning path',
    learnedCount: status.current?.blocks.length ?? 0,
    dueCount: dueCards(progress.deck, undefined, Infinity).length,
    pathways: result.pathways,
  };
}
