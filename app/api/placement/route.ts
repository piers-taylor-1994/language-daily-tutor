import { NextResponse } from 'next/server';
import { askJson, errorResponse } from '@/lib/openai';
import { placementResultPrompt, placementTestPrompt } from '@/lib/ai-prompts';
import { readProgress, completePlacement, updateProgress } from '@/lib/progress';
import { writeStages } from '@/lib/curriculum-file';
import { BLOCK_KINDS, cleanBlocks } from '@/lib/path';
import { hasTargetScript, type LanguageCode } from '@/lib/languages';
import { list, str, targetText } from '@/lib/validate';
import type { Block, Level, LearningUnit, PlacementQuestion, Stage } from '@/lib/types';

export const runtime = 'nodejs';

const LEVELS: Level[] = ['beginner', 'elementary', 'intermediate'];
const MIN_QUESTIONS = 6;

function cleanQuestions(raw: any, language: LanguageCode): PlacementQuestion[] {
  return list(raw?.questions)
    .map((item: any, index: number): PlacementQuestion | null => {
      const answer = str(item?.answer) || targetText(item);
      const prompt = str(item?.prompt);
      if (!prompt || !answer || !hasTargetScript(answer, language)) return null;
      const kind = item?.kind === 'type' ? 'type' : 'choice';
      const choices = kind === 'choice'
        ? [...new Set([answer, ...list(item?.choices).map(str).filter((choice) => choice && hasTargetScript(choice, language))])].slice(0, 4)
        : [];
      if (kind === 'choice' && choices.length < 2) return null;
      return {
        id: index,
        kind,
        prompt,
        hint: str(item?.hint),
        choices,
        answer,
        alternatives: list(item?.alternatives).map(str).filter((alternative) => alternative && alternative !== answer),
        romanization: str(item?.romanization),
        emoji: str(item?.emoji),
      };
    })
    .filter((question): question is PlacementQuestion => question !== null)
    .slice(0, 20);
}

function cleanUnits(raw: unknown, blocks: Block[]): LearningUnit[] {
  if (!Array.isArray(raw)) return [];
  const assigned = new Set<string>();
  const units = raw.map((item: any) => {
    const requested = new Set(Array.isArray(item?.blocks) ? item.blocks.map(str) : []);
    const unitBlocks = blocks.map((block) => block.target).filter((target) => requested.has(target) && !assigned.has(target));
    unitBlocks.forEach((target) => assigned.add(target));
    return { title: str(item?.title), goal: str(item?.goal), blocks: unitBlocks };
  }).filter((unit) => unit.title && unit.goal && unit.blocks.length);
  const unassigned = blocks.map((block) => block.target).filter((target) => !assigned.has(target));
  if (unassigned.length) units.push({
    title: 'Bring it together',
    goal: 'Use these building blocks in a simple, natural conversation.',
    blocks: unassigned,
  });
  return units;
}

function cleanStage(raw: any, language: LanguageCode): Stage {
  const title = str(raw?.title);
  const blocks = cleanBlocks(raw?.blocks).filter((block) => hasTargetScript(block.target, language));
  if (!title || blocks.length !== 16) throw new Error(`Placement route validation failed: the first route must contain 16 valid blocks; found ${blocks.length}.`);
  return {
    id: 'placement-stage',
    title,
    summary: str(raw?.summary),
    blocks,
    units: cleanUnits(raw?.units, blocks),
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const progress = await readProgress();
    if (!progress.setupComplete) return NextResponse.json({ error: 'Choose a language first.' }, { status: 400 });
    const language = progress.settings.targetLanguage;

    if (body?.action === 'start') {
      let lastError: unknown = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const data = await askJson<any>(placementTestPrompt({ language }));
          const questions = cleanQuestions(data, language);
          if (questions.length < MIN_QUESTIONS) throw new Error(`Placement test validation failed: only ${questions.length} valid questions.`);
          return NextResponse.json({ questions });
        } catch (error) {
          lastError = error;
        }
      }
      throw lastError ?? new Error('Placement test generation failed.');
    }

    if (body?.action === 'assess') {
      const questions = cleanQuestions({ questions: body.questions }, language);
      if (questions.length < MIN_QUESTIONS) return NextResponse.json({ error: 'The placement test answers are incomplete.' }, { status: 400 });
      const answers = new Map<number, string>();
      for (const item of list(body.answers)) {
        const id = Number((item as any)?.id);
        if (Number.isInteger(id)) answers.set(id, str((item as any)?.answer));
      }
      const items = questions.map((question) => ({
        kind: question.kind,
        prompt: question.prompt,
        answer: question.answer,
        alternatives: question.alternatives,
        said: answers.get(question.id) ?? '',
      }));

      let lastError: unknown = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const data = await askJson<any>(placementResultPrompt({ language, items, blockKinds: BLOCK_KINDS }));
          const requestedLevel = str(data?.level).toLowerCase();
          const level: Level = LEVELS.includes(requestedLevel as Level) ? requestedLevel as Level : 'beginner';
          const stage = cleanStage(data?.route, language);
          const stages = [stage];
          await writeStages(stages, language);
          const updated = await updateProgress((item) => completePlacement(item, level), language);
          return NextResponse.json({ level, summary: str(data?.summary), stages, progress: updated });
        } catch (error) {
          lastError = error;
        }
      }
      throw lastError ?? new Error('Placement assessment failed.');
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (error) {
    return errorResponse(error, 'Placement test');
  }
}
