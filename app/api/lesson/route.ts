import { NextResponse } from 'next/server';
import { askJson, errorResponse } from '@/lib/openai';
import { lessonPrompt, lessonRetryPrompt } from '@/lib/ai-prompts';
import { readProgress } from '@/lib/progress';
import { readStages } from '@/lib/curriculum-file';
import { activeStages, planLesson } from '@/lib/path';
import { hasTargetScript, languageDefinition, languageWritingPrompt, type LanguageCode } from '@/lib/languages';
import { list, phrase, str } from '@/lib/validate';
import type { Block, Drill, DrillKind, Lesson, LessonMode, Piece, Progress, Vocab } from '@/lib/types';

export const runtime = 'nodejs';

const KIND_ORDER: DrillKind[] = ['picture', 'choose', 'build', 'typeHint', 'typeStrict', 'script', 'translate', 'listen'];

// Some languages attach particles and endings to words, so a token passes when
// it starts with an allowed root. Other languages are checked by the AI instead.
function usesOnlyKnown(text: string, allowed: string[], language: LanguageCode): boolean {
  if (languageDefinition(language).tokenValidation !== 'prefix') return true;
  return text.split(/\s+/).filter(Boolean).every((token) => allowed.some((root) => token.startsWith(root)));
}

function normalizeKind(kind: unknown): DrillKind | null {
  const normalized = kind === 'hangul' ? 'script' : kind;
  return KIND_ORDER.includes(normalized as DrillKind) ? normalized as DrillKind : null;
}

function validateLesson(raw: any, mode: LessonMode, block: Block | undefined, known: Piece[], allowed: string[], previous: Progress, review = false): Lesson {
  const language = previous.settings.targetLanguage;
  const definition = languageDefinition(language);
  const latinScript = definition.script.toLowerCase().includes('latin');
  const p = raw?.pattern ?? {};

  const pattern = {
    ...phrase(p),
    title: str(p.title),
    rule: str(p.rule),
    explanation: str(p.explanation),
    examples: list(p.examples).map(phrase).filter((e) => e.target && usesOnlyKnown(e.target, allowed, language)).slice(0, 3),
  };
  const repeated = !review && previous.sessions.some((session) =>
    (session.targetLanguage ?? language) === language
    && (session.patternTitle === pattern.title || (session.patternTarget && session.patternTarget === pattern.target)),
  );
  const blockRoot = block?.target.replace(/~/g, '').split(/\s+/).find(Boolean);
  const teachesBlock = mode === 'puzzle' || !blockRoot || pattern.target.includes(blockRoot);
  if (!pattern.title || !pattern.target) throw new Error('Lesson validation failed: the pattern title and target-language phrase must both be present.');
  if (repeated) throw new Error('Lesson validation failed: choose a genuinely new pattern that has not appeared in the learner’s lesson history.');
  if (!teachesBlock) throw new Error(`Lesson validation failed: the pattern must include the requested new building block “${block?.target}”.`);
  if (!usesOnlyKnown(pattern.target, allowed, language)) throw new Error('Lesson validation failed: use only the requested block and known vocabulary in the pattern.');

  const sentenceMarkers = mode === 'puzzle'
    ? [...pattern.target.replace(/~/g, '').split(/\s+/), ...list(raw?.combines).map(str)].filter(Boolean)
    : [blockRoot].filter((value): value is string => Boolean(value));
  const sentenceUsesTarget = (sentence: string) => sentenceMarkers.length === 0 || sentenceMarkers.some((marker) => sentence.includes(marker));

  const seen = new Set<DrillKind>();
  const drills: Drill[] = list(raw?.drills)
    .map((d: any): Drill | null => {
      const kind = normalizeKind(d?.kind);
      const answer = str(d?.answer);
      if (!kind || !answer || seen.has(kind)) return null;
      const sentence = str(d?.sentence);
      const englishAnswer = kind === 'translate' || kind === 'listen';
      if (englishAnswer) {
        if (!sentence || sentence === answer) return null;
        if (!usesOnlyKnown(sentence, allowed, language) || !sentenceUsesTarget(sentence)) return null;
        if (!latinScript && (!hasTargetScript(sentence, language) || hasTargetScript(answer, language))) return null;
        const plainEnglish = (text: string) => latinScript || !hasTargetScript(text, language);
        seen.add(kind);
        const prompt = str(d?.prompt) || (kind === 'translate' ? 'Translate the sentence into English.' : 'Listen and type the English meaning.');
        return {
          kind,
          emoji: str(d?.emoji),
          romanization: str(d?.romanization),
          prompt,
          hint: str(d?.hint),
          choices: [],
          answer,
          alternatives: list(d?.alternatives).map(str).filter((option) => option && option !== answer && plainEnglish(option)),
          explanation: str(d?.explanation),
          sentence,
        };
      }
      if (!usesOnlyKnown(answer, allowed, language)) return null;
      const needsChoices = kind === 'picture' || kind === 'choose';
      const choices = needsChoices
        ? [answer, ...list(d?.choices).map(str).filter((c) => c && c !== answer && usesOnlyKnown(c, allowed, language)).slice(0, 3)]
        : [];
      if (needsChoices && choices.length < 2) return null;
      if (kind === 'build' && answer.split(/\s+/).filter(Boolean).length < 2) return null;
      seen.add(kind);
      const prompt = str(d?.prompt) || (kind === 'script' ? languageWritingPrompt(language) : '');
      return {
        kind,
        emoji: str(d?.emoji),
        romanization: str(d?.romanization),
        prompt,
        hint: str(d?.hint),
        choices,
        answer,
        alternatives: list(d?.alternatives).map(str).filter(Boolean),
        explanation: str(d?.explanation),
      };
    })
    .filter((d): d is Drill => d !== null && d.prompt !== '')
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));

  if (drills.length < 4) throw new Error(`Lesson validation failed: at least four valid, distinct drills are required; only ${drills.length} passed validation.`);
  if (!drills.some((d) => d.kind === 'translate') || !drills.some((d) => d.kind === 'listen')) {
    throw new Error('Lesson validation failed: include both a "translate" drill and a "listen" drill with target-language sentences and English answers.');
  }

  const seenWords = new Set<string>();
  const vocab: Vocab[] = list(raw?.vocab)
    .map((v: any): Vocab => ({
      target: str(v?.target) || str(v?.korean) || str(v?.chinese),
      english: str(v?.english),
      romanization: str(v?.romanization),
      emoji: str(v?.emoji),
    }))
    .filter((v) => v.target && v.english && v.emoji && !seenWords.has(v.target) && seenWords.add(v.target))
    .slice(0, 5);

  const knownTargets = new Set(known.map((k) => k.target));
  const combines = mode === 'puzzle' ? list(raw?.combines).map(str).filter((c) => knownTargets.has(c)) : [];
  return { mode, block: mode === 'intro' ? block : undefined, combines, pattern, drills, vocab };
}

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

    const prompt = lessonPrompt({
      progress,
      mode: plan.mode,
      block: plan.block,
      unit: plan.unit ? { ...plan.unit, step: plan.step, total: plan.total } : undefined,
      review,
    });
    const allowed = [plan.block?.target ?? '', ...progress.pieces.map((p) => p.target), ...progress.deck.map((c) => c.target)]
      .flatMap((word) => word.replace(/~/g, '').split(/\s+/))
      .flatMap((token) => token.endsWith('요') && token.length > 1 ? [token, token.slice(0, -1)] : [token])
      .filter(Boolean);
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
