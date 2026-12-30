import { askJson, COURSE_MODEL } from './openai';
import { lessonPrompt, lessonRetryPrompt } from './ai-prompts';
import { todayISO } from './srs';
import { allowedLessonWords, validateLesson } from './lesson-validation';
import { readStageLessonSet, saveStageLesson } from './lesson-set-store';
import type { Lesson, PathwayLessonPreview, Progress, SessionRecord, Stage } from './types';

function courseContext(stage: Stage, examples: PathwayLessonPreview[], guidance: string) {
  const units = (stage.units ?? []).map((unit) => `${unit.title}: ${unit.goal}`).join('\n');
  const sampleLessons = examples.map((example) =>
    `${example.title}: ${example.target} (${example.english}); goal: ${example.goal}`,
  ).join('\n');
  return [
    `Selected course: ${stage.title}. ${stage.summary}`,
    units ? `Full route arc:\n${units}` : '',
    sampleLessons ? `GPT-5.4 pathway preview examples (use as the course's flavor and progression guide, not as a script to copy):\n${sampleLessons}` : '',
    guidance ? `Additional placement guidance:\n${guidance}` : '',
    'This lesson is one step in a complete 16-lesson course. Keep its theme and difficulty progression coherent with the route, while following the current unit goal and only using vocabulary allowed at this step.',
  ].filter(Boolean).join('\n\n');
}

function rememberGeneratedLesson(progress: Progress, stage: Stage, blockTarget: string, lesson: Lesson) {
  const block = stage.blocks.find((item) => item.target === blockTarget);
  if (block && !progress.pieces.some((piece) => piece.target === block.target)) {
    progress.pieces.push({ ...block, addedOn: todayISO() });
  }
  progress.sessions.push({
    date: todayISO(),
    targetLanguage: progress.settings.targetLanguage,
    mode: 'intro',
    patternTitle: lesson.pattern.title,
    patternTarget: lesson.pattern.target,
    patternEnglish: lesson.pattern.english,
    summary: { wentWell: '', toFix: '', remember: '', phrases: [] },
    drillsCorrect: 0,
    drillsTotal: lesson.drills.length,
    xp: 0,
  } satisfies SessionRecord);
}

export async function generateStageLessons(
  progress: Progress,
  stage: Stage,
  options: { examples?: PathwayLessonPreview[]; guidance?: string } = {},
) {
  if (!stage.blocks.length) throw new Error('This route has no lessons to prepare.');
  const stored = await readStageLessonSet(progress.settings.targetLanguage, stage);
  const examples = options.examples?.length ? options.examples : stored?.examples ?? [];
  const guidance = options.guidance?.trim().slice(0, 1000) || stored?.guidance || '';
  const direction = courseContext(stage, examples, guidance);
  const working: Progress = {
    ...progress,
    pieces: [...progress.pieces],
    sessions: [...progress.sessions],
  };

  for (const [index, block] of stage.blocks.entries()) {
    const unit = stage.units?.find((item) => item.blocks.includes(block.target));
    const unitBlocks = unit?.blocks.filter((target) => stage.blocks.some((candidate) => candidate.target === target)) ?? [];
    const plan = {
      mode: 'intro' as const,
      block,
      unit: unit ? { ...unit, step: unitBlocks.indexOf(block.target) + 1, total: unitBlocks.length } : undefined,
    };
    const cached = stored?.lessons[block.target];
    if (cached) {
      rememberGeneratedLesson(working, stage, block.target, cached);
      continue;
    }

    const prompt = lessonPrompt({ ...plan, progress: working, courseContext: direction });
    const allowed = allowedLessonWords(block, working);
    let lesson: Lesson | null = null;
    let lastValidationError: Error | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const raw = await askJson<any>(
          attempt === 0 ? prompt : lessonRetryPrompt(prompt, lastValidationError?.message ?? 'The lesson did not pass validation.'),
          COURSE_MODEL,
          { reasoningEffort: attempt === 0 ? 'medium' : 'high' },
        );
        lesson = validateLesson(raw, 'intro', block, working.pieces, allowed, working, false, true);
        if (plan.unit) lesson.learningUnit = { title: plan.unit.title, goal: plan.unit.goal, step: plan.unit.step ?? 1, total: plan.unit.total ?? 1 };
        break;
      } catch (error) {
        if (!(error instanceof Error) || !error.message.startsWith('Lesson validation failed:')) throw error;
        lastValidationError = error;
      }
    }
    if (!lesson) throw lastValidationError ?? new Error(`Lesson generation failed for ${block.target}.`);

    await saveStageLesson(progress.settings.targetLanguage, stage, block.target, lesson, { examples, guidance });
    rememberGeneratedLesson(working, stage, block.target, lesson);
    console.info(`Prepared course lesson ${index + 1}/${stage.blocks.length} for ${stage.id}.`);
  }

  return { stageId: stage.id, lessonCount: stage.blocks.length };
}
