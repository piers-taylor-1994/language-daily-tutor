import { NextResponse } from 'next/server';
import { askJson, errorResponse } from '@/lib/openai';
import { lessonPrompt, lessonRetryPrompt } from '@/lib/ai-prompts';
import { readProgress } from '@/lib/progress';
import { readStages } from '@/lib/curriculum-file';
import { activeStages, planLesson } from '@/lib/path';
import { str } from '@/lib/validate';
import { allowedLessonWords, validateLesson } from '@/lib/lesson-validation';
import { readStageLesson } from '@/lib/lesson-set-store';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const repeatBlock = str(body?.repeatBlock) || str(body?.repeatKorean);
    const progress = await readProgress();
    const stages = await readStages(progress.settings.targetLanguage);
    let review = false;
    let plan = planLesson(stages, progress);
    if (repeatBlock) {
      const learned = progress.pieces.some((piece) => piece.target === repeatBlock);
      const stage = activeStages(stages).find((item) => item.blocks.some((candidate) => candidate.target === repeatBlock));
      const block = stage?.blocks.find((candidate) => candidate.target === repeatBlock);
      if (!learned || !block) return NextResponse.json({ error: 'That lesson is not available to repeat.' }, { status: 404 });
      const unit = stage?.units?.find((item) => item.blocks.includes(repeatBlock));
      const unitBlocks = unit?.blocks.filter((target) => stage?.blocks.some((candidate) => candidate.target === target)) ?? [];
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

    if (!repeatBlock && plan.mode === 'intro' && plan.block) {
      const stage = activeStages(stages).find((item) => item.blocks.some((block) => block.target === plan.block?.target));
      if (stage) {
        const prepared = await readStageLesson(progress.settings.targetLanguage, stage, plan.block.target);
        if (prepared) return NextResponse.json(prepared);
      }
    }

    const prompt = lessonPrompt({
      progress,
      mode: plan.mode,
      block: plan.block,
      unit: plan.unit ? { ...plan.unit, step: plan.step, total: plan.total } : undefined,
      review,
    });
    const allowed = allowedLessonWords(plan.block, progress);
    let retryPrompt = prompt;
    let lastValidationError: Error | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const lesson = validateLesson(await askJson<any>(retryPrompt), plan.mode, plan.block, progress.pieces, allowed, progress, review);
        if (plan.unit) lesson.learningUnit = { title: plan.unit.title, goal: plan.unit.goal, step: plan.step ?? 1, total: plan.total ?? 1 };
        return NextResponse.json(lesson);
      } catch (error) {
        if (!(error instanceof Error) || !error.message.startsWith('Lesson validation failed:')) throw error;
        lastValidationError = error;
        console.warn(`Lesson generation attempt ${attempt + 1} failed validation: ${error.message}`);
        if (attempt < 2) retryPrompt = lessonRetryPrompt(prompt, error.message);
      }
    }
    throw lastValidationError ?? new Error('Lesson generation failed validation.');
  } catch (error) {
    return errorResponse(error, 'Lesson generation');
  }
}
