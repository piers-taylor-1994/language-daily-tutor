import { NextResponse } from 'next/server';
import { askJson, errorResponse } from '@/lib/openai';
import { addBlocksPrompt, draftRoutesPrompt, learnerProfile, replaceBlocksPrompt, suggestionsPrompt } from '@/lib/ai-prompts';
import { readProgress } from '@/lib/progress';
import { readStages, writeStages } from '@/lib/curriculum-file';
import { allBlocks, BLOCK_KINDS, cleanBlocks, pathStatus } from '@/lib/path';
import type { Block, LearningUnit, Stage } from '@/lib/types';
import { hasTargetScript } from '@/lib/languages';

export const runtime = 'nodejs';

const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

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

function appendToStage(stage: Stage, additions: Block[]): Stage {
  const units = [...(stage.units ?? [])];
  const addedTargets = additions.map((block) => block.target);
  const personal = units.find((unit) => unit.title === 'Your added lessons');
  if (personal) personal.blocks = [...personal.blocks, ...addedTargets];
  else units.push({
    title: 'Your added lessons',
    goal: 'Practice the building blocks you chose in a useful conversation.',
    blocks: addedTargets,
  });
  return { ...stage, blocks: [...stage.blocks, ...additions], units };
}

// Offers three routes for the next stage. A request from the learner shapes all three.
async function draftRoutes(request: string): Promise<Stage[]> {
  const progress = await readProgress();
  const stages = await readStages(progress.settings.targetLanguage);
  const known = progress.pieces.map((piece) => `${piece.target} = ${piece.english} (${piece.kind})`);
  const taken = new Set(allBlocks(stages).map((block) => block.target));

  const direction = request
    ? `The learner asked for this specifically: "${request}". Make all three routes serve that request, each in a different way.`
    : 'Offer three clearly different directions the learner might enjoy, for example feelings and dates, food and daily life, plans and places.';

  const prompt = draftRoutesPrompt({
    language: progress.settings.targetLanguage,
    profile: learnerProfile(progress.settings),
    direction,
    known,
    taken: [...taken],
    routes: stages.map((stage) => stage.title),
    blockKinds: BLOCK_KINDS,
  });

  const data = await askJson<{ routes?: unknown }>(prompt);
  const routes = (Array.isArray(data.routes) ? data.routes : [])
    .slice(0, 3)
    .map((item: any, index): Stage => {
      const blocks = cleanBlocks(item?.blocks, taken).filter((block) => hasTargetScript(block.target, progress.settings.targetLanguage));
      return {
        id: `route-${index + 1}`,
        title: str(item?.title),
        summary: str(item?.summary),
        blocks,
        units: cleanUnits(item?.units, blocks),
      };
    })
    .filter((route) => route.title && route.blocks.length >= 12);

  if (routes.length < 2) throw new Error('The routes were too short.');
  return routes;
}

export async function GET() {
  const progress = await readProgress();
  return NextResponse.json({ stages: await readStages(progress.settings.targetLanguage) });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);

    if (body?.action === 'routes') {
      return NextResponse.json({ routes: await draftRoutes(str(body.request).slice(0, 300)) });
    }

    if (body?.action === 'suggestions') {
      const progress = await readProgress();
      const stages = await readStages(progress.settings.targetLanguage);
      const status = pathStatus(stages, progress.pieces);
      const known = progress.pieces.map((piece) => `${piece.target} = ${piece.english}`);
      const upcoming = status.current?.blocks.filter((block) => !progress.pieces.some((piece) => piece.target === block.target)).slice(0, 8)
        .map((block) => `${block.target} = ${block.english}`) ?? [];
      const taken = new Set(allBlocks(stages).map((block) => block.target));
      const data = await askJson<{ blocks?: unknown }>(suggestionsPrompt({ language: progress.settings.targetLanguage, known, upcoming, taken: [...taken] }));
      const blocks = cleanBlocks(data.blocks, taken)
        .filter((block) => hasTargetScript(block.target, progress.settings.targetLanguage))
        .slice(0, 3);
      return NextResponse.json({ blocks });
    }

    if (body?.action === 'choose') {
      const route = body.route ?? {};
      const title = str(route.title);
      const progress = await readProgress();
      const stages = await readStages(progress.settings.targetLanguage);
      const blocks = cleanBlocks(route.blocks, new Set(allBlocks(stages).map((block) => block.target)))
        .filter((block) => hasTargetScript(block.target, progress.settings.targetLanguage));
      if (!title || blocks.length < 12) return NextResponse.json({ error: 'That route is incomplete.' }, { status: 400 });

      // Switching away from an unfinished stage keeps its learned blocks; the rest are set aside.
      const { current, complete } = pathStatus(stages, progress.pieces);
      const leaving = !!current && !complete && current.blocks.some((block) => !progress.pieces.some((p) => p.target === block.target));
      const updated = stages.map((stage) => (leaving && stage.id === current?.id ? { ...stage, abandoned: true } : stage));
      const stage: Stage = { id: `stage-${stages.length + 1}`, title, summary: str(route.summary), blocks, units: cleanUnits(route.units, blocks) };

      const next = [...updated, stage];
      await writeStages(next, progress.settings.targetLanguage);
      return NextResponse.json({ stages: next, stageId: stage.id });
    }

    if (body?.action === 'add-block') {
      const progress = await readProgress();
      const stages = await readStages(progress.settings.targetLanguage);
      const stage = stages.find((s) => s.id === str(body.stageId));
      const block = cleanBlocks([body.block], new Set(allBlocks(stages).map((item) => item.target)))
        .filter((item) => hasTargetScript(item.target, progress.settings.targetLanguage))[0] as Block | undefined;
      if (!stage || stage.abandoned || !block) return NextResponse.json({ error: 'That suggestion is no longer available.' }, { status: 400 });
      if (progress.pieces.some((piece) => piece.target === block.target)) return NextResponse.json({ error: 'You already know that block.' }, { status: 400 });
      const next = stages.map((item) => item.id === stage.id ? appendToStage(item, [block]) : item);
      await writeStages(next, progress.settings.targetLanguage);
      return NextResponse.json({ stages: next });
    }

    if (body?.action === 'replace-block') {
      // Swaps one block the learner has not learned yet. Learned blocks and other routes are left alone.
      const stageId = str(body.stageId);
      const target = str(body.target) || str(body.korean);
      const want = str(body.request).slice(0, 200);
      if (!stageId || !target || !want) return NextResponse.json({ error: 'stageId, target and request are required.' }, { status: 400 });

      const progress = await readProgress();
      const stages = await readStages(progress.settings.targetLanguage);
      const stage = stages.find((s) => s.id === stageId);
      if (!stage || stage.abandoned) return NextResponse.json({ error: 'That route is not active.' }, { status: 400 });
      const index = stage.blocks.findIndex((block) => block.target === target);
      if (index < 0) return NextResponse.json({ error: 'That block is not in this route.' }, { status: 400 });
      if (progress.pieces.some((piece) => piece.target === target)) {
        return NextResponse.json({ error: 'You have already learned that block.' }, { status: 400 });
      }

      const old = stage.blocks[index];
      // The replacement may reuse the old block's target text only if it is the one being replaced, so drop it from the taken set.
      const taken = new Set(allBlocks(stages).map((block) => block.target));
      taken.delete(target);
      const prompt = replaceBlocksPrompt({ language: progress.settings.targetLanguage, profile: learnerProfile(progress.settings), old, want, stage, blockKinds: BLOCK_KINDS, taken: [...taken] });

      // Nothing is dropped silently. If any piece is already in the course, the whole request is refused,
      // so the learner can write a different replacement.
      const replacements = cleanBlocks((await askJson<{ blocks?: unknown }>(prompt)).blocks)
        .filter((block) => hasTargetScript(block.target, progress.settings.targetLanguage));
      if (replacements.length === 0) {
        return NextResponse.json({ error: 'Could not find a usable piece. Try a different replacement.' }, { status: 400 });
      }
      const clashes = replacements.filter((block) => taken.has(block.target));
      if (clashes.length > 0) {
        const names = clashes.map((block) => block.target).join(', ');
        return NextResponse.json({ error: `${names} is already in your course. Try a different replacement.` }, { status: 400 });
      }

      // The route's length is not fixed, so the replacement can add or drop blocks around the old one.
      const next = stages.map((s) => (s.id === stageId
        ? {
            ...s,
            blocks: s.blocks.flatMap((b, i) => (i === index ? replacements : [b])),
            units: s.units?.map((unit) => unit.blocks.includes(target)
              ? { ...unit, blocks: unit.blocks.flatMap((item) => item === target ? replacements.map((block) => block.target) : [item]) }
              : unit),
          }
        : s));
      await writeStages(next, progress.settings.targetLanguage);
      return NextResponse.json({ stages: next });
    }

    if (body?.action === 'remove-block') {
      const stageId = str(body.stageId);
      const target = str(body.target) || str(body.korean);
      if (!stageId || !target) return NextResponse.json({ error: 'stageId and block are required.' }, { status: 400 });
      const progress = await readProgress();
      const stages = await readStages(progress.settings.targetLanguage);
      const stage = stages.find((s) => s.id === stageId);
      if (!stage || stage.abandoned) return NextResponse.json({ error: 'That route is not active.' }, { status: 400 });
      if (progress.pieces.some((piece) => piece.target === target)) return NextResponse.json({ error: 'Learned blocks cannot be removed.' }, { status: 400 });
      if (!stage.blocks.some((block) => block.target === target)) return NextResponse.json({ error: 'That block is not in this route.' }, { status: 404 });
      const next = stages.map((item) => item.id === stageId ? {
        ...item,
        blocks: item.blocks.filter((block) => block.target !== target),
        units: item.units?.map((unit) => ({ ...unit, blocks: unit.blocks.filter((block) => block !== target) })).filter((unit) => unit.blocks.length),
      } : item);
      await writeStages(next, progress.settings.targetLanguage);
      return NextResponse.json({ stages: next });
    }

    if (body?.action === 'add-blocks') {
      // Appends the learner's suggested pieces to the active route. Learned blocks are not touched.
      const stageId = str(body.stageId);
      const want = str(body.request).slice(0, 200);
      if (!stageId || !want) return NextResponse.json({ error: 'stageId and request are required.' }, { status: 400 });

      const progress = await readProgress();
      const stages = await readStages(progress.settings.targetLanguage);
      const stage = stages.find((s) => s.id === stageId);
      if (!stage || stage.abandoned) return NextResponse.json({ error: 'That route is not active.' }, { status: 400 });

      const taken = new Set(allBlocks(stages).map((block) => block.target));
      const prompt = addBlocksPrompt({ language: progress.settings.targetLanguage, profile: learnerProfile(progress.settings), stage, want, blockKinds: BLOCK_KINDS, taken: [...taken] });

      const blocks = cleanBlocks((await askJson<{ blocks?: unknown }>(prompt)).blocks)
        .filter((block) => hasTargetScript(block.target, progress.settings.targetLanguage));
      if (blocks.length === 0) {
        return NextResponse.json({ error: 'Could not find a usable piece. Try a different suggestion.' }, { status: 400 });
      }
      // Like replacements, nothing is dropped silently: a clash refuses the whole request.
      const clashes = blocks.filter((block) => taken.has(block.target));
      if (clashes.length > 0) {
        const names = clashes.map((block) => block.target).join(', ');
        return NextResponse.json({ error: `${names} is already in your course. Try a different suggestion.` }, { status: 400 });
      }

      const next = stages.map((s) => (s.id === stageId ? appendToStage(s, blocks) : s));
      await writeStages(next, progress.settings.targetLanguage);
      return NextResponse.json({ stages: next });
    }

    if (body?.action === 'move-block') {
      // Swaps an unlearned block with the next unlearned block above or below it.
      // Learned blocks keep their places, so only the upcoming order changes.
      const stageId = str(body.stageId);
      const target = str(body.target) || str(body.korean);
      const direction = body.direction === 'up' ? -1 : body.direction === 'down' ? 1 : 0;
      if (!stageId || !target || !direction) return NextResponse.json({ error: 'stageId, target and direction are required.' }, { status: 400 });

      const progress = await readProgress();
      const stages = await readStages(progress.settings.targetLanguage);
      const learned = new Set(progress.pieces.map((piece) => piece.target));
      const stage = stages.find((s) => s.id === stageId);
      if (!stage || stage.abandoned) return NextResponse.json({ error: 'That route is not active.' }, { status: 400 });
      if (learned.has(target)) return NextResponse.json({ error: 'Learned blocks cannot be moved.' }, { status: 400 });

      const upcoming = stage.blocks.map((block, index) => ({ block, index })).filter(({ block }) => !learned.has(block.target));
      const at = upcoming.findIndex(({ block }) => block.target === target);
      const swapWith = upcoming[at + direction];
      if (at < 0 || !swapWith) return NextResponse.json({ error: 'That block cannot move further.' }, { status: 400 });

      const blocks = [...stage.blocks];
      const moving = upcoming[at];
      blocks[moving.index] = swapWith.block;
      blocks[swapWith.index] = moving.block;
      const next = stages.map((s) => (s.id === stageId ? { ...s, blocks } : s));
      await writeStages(next, progress.settings.targetLanguage);
      return NextResponse.json({ stages: next });
    }

    if (body?.action === 'reorder-blocks') {
      const stageId = str(body.stageId);
      const order: string[] = Array.isArray(body.order) ? body.order.map((value: unknown) => str(value)) : [];
      if (!stageId) return NextResponse.json({ error: 'stageId is required.' }, { status: 400 });
      const progress = await readProgress();
      const stages = await readStages(progress.settings.targetLanguage);
      const stage = stages.find((s) => s.id === stageId);
      if (!stage || stage.abandoned) return NextResponse.json({ error: 'That route is not active.' }, { status: 400 });
      const learned = new Set(progress.pieces.map((piece) => piece.target));
      const upcoming = stage.blocks.filter((block) => !learned.has(block.target));
      if (order.length !== upcoming.length || new Set(order).size !== upcoming.length || order.some((target) => !upcoming.some((block) => block.target === target))) {
        return NextResponse.json({ error: 'The new order must include each upcoming block exactly once.' }, { status: 400 });
      }
      const reordered = order.map((target) => upcoming.find((block) => block.target === target)!);
      let index = 0;
      const blocks = stage.blocks.map((block) => learned.has(block.target) ? block : reordered[index++]);
      const next = stages.map((item) => item.id === stageId ? { ...item, blocks } : item);
      await writeStages(next, progress.settings.targetLanguage);
      return NextResponse.json({ stages: next });
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (error) {
    return errorResponse(error, 'Path drafting');
  }
}
