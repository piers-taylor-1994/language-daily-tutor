import { NextResponse } from 'next/server';
import { activeStages } from '@/lib/path';
import { readStages } from '@/lib/curriculum-file';
import { generateStageLessons } from '@/lib/course-lesson-generation';
import { errorResponse } from '@/lib/openai';
import { readProgress } from '@/lib/progress';
import { hasTargetScript } from '@/lib/languages';
import { str } from '@/lib/validate';
import type { PathwayLessonPreview } from '@/lib/types';

export const runtime = 'nodejs';

function cleanExamples(raw: unknown, targets: Set<string>, language: Parameters<typeof hasTargetScript>[1]): PathwayLessonPreview[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 3).flatMap((item: any): PathwayLessonPreview[] => {
    const blockTarget = str(item?.blockTarget);
    const title = str(item?.title).slice(0, 90);
    const target = str(item?.target).slice(0, 140);
    const english = str(item?.english).slice(0, 140);
    const goal = str(item?.goal).slice(0, 160);
    if (!targets.has(blockTarget) || !title || !target || !english || !goal || !hasTargetScript(target, language)) return [];
    return [{ blockTarget, title, target, english, goal, emoji: str(item?.emoji).slice(0, 12) || '💬' }];
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const stageId = str(body?.stageId);
    if (!stageId) return NextResponse.json({ error: 'stageId is required.' }, { status: 400 });

    const progress = await readProgress();
    const stage = activeStages(await readStages(progress.settings.targetLanguage)).find((item) => item.id === stageId);
    if (!stage) return NextResponse.json({ error: 'That route is not active.' }, { status: 404 });

    const examples = cleanExamples(body?.examples, new Set(stage.blocks.map((block) => block.target)), progress.settings.targetLanguage);
    const result = await generateStageLessons(progress, stage, {
      examples,
      guidance: str(body?.guidance).slice(0, 1000),
    });
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, 'Course lesson generation');
  }
}
