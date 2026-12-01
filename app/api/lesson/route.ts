import { NextResponse } from 'next/server';
import { askJson, errorResponse } from '@/lib/openai';
import { lessonPrompt, lessonRetryPrompt } from '@/lib/ai-prompts';
import { readProgress } from '@/lib/progress';
import { readStages } from '@/lib/curriculum-file';
import { activeStages, planLesson } from '@/lib/path';
import { list, phrase, str } from '@/lib/validate';
import type { Block, Drill, DrillKind, Lesson, LessonMode, Piece, Progress, Vocab } from '@/lib/types';

export const runtime = 'nodejs';

const KIND_ORDER: DrillKind[] = ['picture', 'choose', 'build', 'typeHint', 'typeStrict', 'hangul'];

// Every Korean word must start with something the learner knows (or the new block).
// Particles and endings attach to words, so "나는" passes because it starts with "나".
function usesOnlyKnown(text: string, allowed: string[]): boolean {
  return text.split(/\s+/).filter(Boolean).every((token) => allowed.some((root) => token.startsWith(root)));
}

function validateLesson(raw: any, mode: LessonMode, block: Block | undefined, known: Piece[], allowed: string[], previous: Progress, review = false): Lesson {
  const p = raw?.pattern ?? {};
  const seen = new Set<DrillKind>();
  const drills: Drill[] = list(raw?.drills)
    .map((d: any): Drill | null => {
      const kind = KIND_ORDER.includes(d?.kind) ? d.kind as DrillKind : null;
      const answer = str(d?.answer);
      if (!kind || !answer || seen.has(kind) || !usesOnlyKnown(answer, allowed)) return null;
      const needsChoices = kind === 'picture' || kind === 'choose';
      const choices = needsChoices
        ? [answer, ...list(d?.choices).map(str).filter((c) => c && c !== answer && usesOnlyKnown(c, allowed)).slice(0, 3)]
        : [];
      if (needsChoices && choices.length < 2) return null;
      if (kind === 'build' && answer.split(/\s+/).filter(Boolean).length < 2) return null;
      seen.add(kind);
      return {
        kind,
        emoji: str(d?.emoji),
        romanization: str(d?.romanization),
        prompt: str(d?.prompt) || (kind === 'hangul' ? 'Write this in Hangul' : ''),
        hint: str(d?.hint),
        choices,
        answer,
        alternatives: list(d?.alternatives).map(str).filter(Boolean),
        explanation: str(d?.explanation),
      };
    })
    .filter((d): d is Drill => d !== null && d.prompt !== '')
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));

  const pattern = {
    ...phrase(p),
    title: str(p.title),
    rule: str(p.rule),
    explanation: str(p.explanation),
    examples: list(p.examples).map(phrase).filter((e) => e.korean && usesOnlyKnown(e.korean, allowed)).slice(0, 3),
  };
  const repeated = !review && (previous.patternsCovered.includes(pattern.title)
    || previous.sessions.some((session) => session.patternKorean && session.patternKorean === pattern.korean));
  const blockRoot = block?.korean.replace(/~/g, '').split(/\s+/).find(Boolean);
  const teachesBlock = mode === 'puzzle' || !blockRoot || pattern.korean.includes(blockRoot);
  if (!pattern.title || !pattern.korean || repeated || !teachesBlock || !usesOnlyKnown(pattern.korean, allowed) || drills.length < 4) {
    console.error('Lesson rejected. Raw model output:', JSON.stringify(raw).slice(0, 3000));
    throw new Error('Lesson was incomplete.');
  }

  const seenWords = new Set<string>();
  const vocab: Vocab[] = list(raw?.vocab)
    .map((v: any): Vocab => ({
      korean: str(v?.korean),
      english: str(v?.english),
      romanization: str(v?.romanization),
      emoji: str(v?.emoji),
    }))
    .filter((v) => v.korean && v.english && v.emoji && !seenWords.has(v.korean) && seenWords.add(v.korean))
    .slice(0, 5);

  const knownKorean = new Set(known.map((k) => k.korean));
  const combines = mode === 'puzzle' ? list(raw?.combines).map(str).filter((c) => knownKorean.has(c)) : [];
  return { mode, block: mode === 'intro' ? block : undefined, combines, pattern, drills, vocab };
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const repeatBlock = str(body?.repeatBlock);
    const progress = await readProgress();
    const stages = await readStages();
    let review = false;
    let plan = planLesson(stages, progress);
    if (repeatBlock) {
      const learned = progress.pieces.some((piece) => piece.korean === repeatBlock);
      const stage = activeStages(stages).find((item) => item.blocks.some((candidate) => candidate.korean === repeatBlock));
      const block = stage?.blocks.find((candidate) => candidate.korean === repeatBlock);
      if (!learned || !block) return NextResponse.json({ error: 'That lesson is not available to repeat.' }, { status: 404 });
      const unit = stage?.units?.find((item) => item.blocks.includes(repeatBlock));
      const unitBlocks = unit?.blocks.filter((korean) => stage?.blocks.some((candidate) => candidate.korean === korean)) ?? [];
      plan = {
        mode: 'intro',
        block,
        unit,
        step: unit ? unitBlocks.indexOf(repeatBlock) + 1 : undefined,
        total: unit ? unitBlocks.length : undefined,
      };
      review = true;
    }
    if (!plan) return NextResponse.json({ error: 'There are no building blocks to learn yet.' }, { status: 409 });

    const prompt = lessonPrompt({
      progress,
      mode: plan.mode,
      block: plan.block,
      unit: plan.unit ? { ...plan.unit, step: plan.step, total: plan.total } : undefined,
      review,
    });
    const allowed = [plan.block?.korean ?? '', ...progress.pieces.map((p) => p.korean), ...progress.deck.map((c) => c.korean)]
      .flatMap((word) => word.replace(/~/g, '').split(/\s+/))
      .flatMap((token) => token.endsWith('요') && token.length > 1 ? [token, token.slice(0, -1)] : [token])
      .filter(Boolean);
    const build = async () => {
      const lesson = validateLesson(await askJson<any>(prompt), plan.mode, plan.block, progress.pieces, allowed, progress, review);
      if (plan.unit) lesson.learningUnit = { title: plan.unit.title, goal: plan.unit.goal, step: plan.step ?? 1, total: plan.total ?? 1 };
      return lesson;
    };

    try {
      return NextResponse.json(await build());
    } catch (error) {
      if (!(error instanceof Error) || error.message !== 'Lesson was incomplete.') throw error;
      const lesson = validateLesson(await askJson<any>(lessonRetryPrompt(prompt)), plan.mode, plan.block, progress.pieces, allowed, progress, review);
      if (plan.unit) lesson.learningUnit = { title: plan.unit.title, goal: plan.unit.goal, step: plan.step ?? 1, total: plan.total ?? 1 };
      return NextResponse.json(lesson);
    }
  } catch (error) {
    return errorResponse(error, 'Lesson generation');
  }
}
