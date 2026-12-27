import { NextResponse } from 'next/server';
import { ROLEPLAY_MODEL, askJson, errorResponse } from '@/lib/openai';
import { roleplayPrompt, roleplayRetryPrompt } from '@/lib/ai-prompts';
import { readProgress } from '@/lib/progress';
import { hasTargetScript, languageDefinition, scriptPattern, type LanguageCode } from '@/lib/languages';
import { normalizeRoleplayMood } from '@/lib/roleplay-sprite';
import { list, str, targetText } from '@/lib/validate';
import type { ChatTurn, MessageFeedback, RoleplayReply } from '@/lib/types';

export const runtime = 'nodejs';

class RoleplayValidationError extends Error {}

const LATIN_CLASS = 'A-Za-z\\u00C0-\\u024F\\u1E00-\\u1EFF\\u0300-\\u036F';

function usesLatinScript(language: LanguageCode): boolean {
  return scriptPattern(language).test('a');
}

function hasTargetCharacters(text: string, language: LanguageCode): boolean {
  return !usesLatinScript(language) && hasTargetScript(text, language);
}

function normalizeForRepeat(text: string): string {
  return text.toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
}

function bigramSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const grams = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) {
    const gram = a.slice(i, i + 2);
    grams.set(gram, (grams.get(gram) ?? 0) + 1);
  }
  let overlap = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const gram = b.slice(i, i + 2);
    const count = grams.get(gram) ?? 0;
    if (count > 0) {
      overlap++;
      grams.set(gram, count - 1);
    }
  }
  return (2 * overlap) / (Math.max(0, a.length - 1) + Math.max(0, b.length - 1));
}

function findRepeatedReply(target: string, history: ChatTurn[]): string | null {
  const normalized = normalizeForRepeat(target);
  if (!normalized) return null;
  for (const turn of history) {
    if (turn.role !== 'teacher') continue;
    const previous = normalizeForRepeat(turn.text);
    if (!previous) continue;
    if (normalized === previous) return turn.text;
    if (normalized.length >= 6 && previous.length >= 6 && bigramSimilarity(normalized, previous) >= 0.82) {
      return turn.text;
    }
  }
  return null;
}

function extractQuestions(text: string): string[] {
  return (text.match(/[^.!?。！？\n]+[?？]/g) ?? []).map((part) => part.trim()).filter(Boolean);
}

// Some models append pinyin, transliteration, or English glosses to target text.
// Strip those annotations from non-Latin targets so the reply bubble shows target
// text only; validation below rejects a reply that becomes empty after cleanup.
function cleanTargetText(value: unknown, language: LanguageCode): string {
  const text = targetText(value);
  if (!text || usesLatinScript(language)) return text;
  const parenthetical = new RegExp(`[\\(（\\[【][^\\)）\\]】]*[${LATIN_CLASS}][^\\)）\\]】]*[\\)）\\]】]`, 'g');
  const latinRuns = new RegExp(`[${LATIN_CLASS}]+`, 'g');
  return text
    .replace(parenthetical, ' ')
    .replace(latinRuns, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(?:\s+[,.!?;:]+\s*)+/g, ' ')
    .replace(/\s+([，。！？；：、）】」』])/g, '$1')
    .replace(/([（【「『])\s+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function validateReply(raw: any, hadLearnerMessage: boolean, language: LanguageCode): RoleplayReply {
  const characters = languageDefinition(language).characters;
  const replyTarget = cleanTargetText(raw?.reply, language);
  const reply = { target: replyTarget, english: str(raw?.reply?.english) };
  if (!reply.target) throw new RoleplayValidationError('reply.target was empty after removing romanization.');
  if (!usesLatinScript(language) && !hasTargetScript(reply.target, language)) {
    throw new RoleplayValidationError(`reply.target must be written in ${characters}, without romanization or English.`);
  }
  if (reply.english && hasTargetCharacters(reply.english, language)) {
    throw new RoleplayValidationError('reply.english must be a plain English translation without target-language characters, pinyin, or gloss pairs.');
  }

  let feedback: MessageFeedback | null = null;
  if (hadLearnerMessage && raw?.feedback && typeof raw.feedback === 'object') {
    const severity = ['good', 'awkward', 'incorrect'].includes(raw.feedback.severity)
      ? raw.feedback.severity as MessageFeedback['severity']
      : (raw.feedback.ok === true ? 'good' : 'incorrect');
    const rawFeedbackTarget = targetText(raw.feedback);
    const feedbackTarget = rawFeedbackTarget ? cleanTargetText(raw.feedback, language) : '';
    if (rawFeedbackTarget && !feedbackTarget) {
      throw new RoleplayValidationError('feedback.target must be written in target-language characters without romanization or English.');
    }
    if (feedbackTarget && !usesLatinScript(language) && !hasTargetScript(feedbackTarget, language)) {
      throw new RoleplayValidationError(`feedback.target must be written in ${characters}.`);
    }
    const feedbackEnglish = str(raw.feedback.english);
    if (feedbackEnglish && hasTargetCharacters(feedbackEnglish, language)) {
      throw new RoleplayValidationError('feedback.english must be plain English without target-language characters or pinyin.');
    }
    feedback = {
      ok: severity !== 'incorrect',
      severity,
      target: feedbackTarget,
      note: str(raw.feedback.note),
      english: feedbackEnglish,
      saidMeaning: str(raw.feedback.saidMeaning),
      problem: str(raw.feedback.problem),
      betterMeaning: str(raw.feedback.betterMeaning),
      whyBetter: str(raw.feedback.whyBetter),
      mood: normalizeRoleplayMood(raw.feedback.mood),
    };
  }
  return { reply, feedback };
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const scenario = body?.scenario;
  const pattern = body?.pattern;
  if (!str(scenario?.setting) || !targetText(pattern)) {
    return NextResponse.json({ error: 'scenario and pattern are required.' }, { status: 400 });
  }

  const history: ChatTurn[] = list(body.history)
    .map((turn: any) => ({
      role: turn?.role === 'teacher' ? 'teacher' : 'learner',
      text: str(turn?.text),
      english: str(turn?.english) || undefined,
    }) as ChatTurn)
    .filter((turn) => turn.text)
    .slice(-12);
  const learnerMessage = str(body.learnerMessage).slice(0, 300);

  try {
    const progress = await readProgress();
    const transcript = history
      .map((turn) => turn.role === 'teacher'
        ? `Teacher: ${turn.text}${turn.english ? ` (English: ${turn.english})` : ''}`
        : `Learner: ${turn.text}`)
      .join('\n') || '(the conversation has just started; you speak first)';
    const askedQuestions = [...new Set(history.flatMap((turn) => turn.role === 'teacher' ? extractQuestions(turn.text) : []))];

    // Words the learner has met. Replies stay close to these so the roleplay is a step up, not a jump.
    const known = [...progress.pieces.map((p) => p.target), ...progress.deck.map((c) => c.target)].slice(-80).join(', ');

    const prompt = roleplayPrompt({
      settings: progress.settings,
      character: str(scenario.character),
      setting: str(scenario.setting),
      goal: str(scenario.goal),
      pattern: { target: targetText(pattern), english: str(pattern.english) },
      known,
      transcript,
      learnerMessage,
      askedQuestions,
    });

    let retryPrompt = prompt;
    let lastValidationError: Error | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const raw = await askJson<any>(retryPrompt, ROLEPLAY_MODEL);
        const reply = validateReply(raw, Boolean(learnerMessage), progress.settings.targetLanguage);
        const repeated = findRepeatedReply(reply.reply.target, history);
        if (repeated) {
          if (attempt === 0) {
            console.warn(`Roleplay reply repeated an earlier tutor line: ${repeated}`);
            retryPrompt = roleplayRetryPrompt(
              prompt,
              `reply repeated an earlier tutor line ("${repeated}"). Write a fresh reply that responds to the learner's latest message and moves the conversation forward.`,
            );
            continue;
          }
          console.warn(`Roleplay reply still repeated an earlier tutor line after retry: ${repeated}`);
        }
        return NextResponse.json(reply);
      } catch (error) {
        if (!(error instanceof RoleplayValidationError)) throw error;
        lastValidationError = error;
        console.warn(`Roleplay reply attempt ${attempt + 1} failed validation: ${error.message}`);
        if (attempt === 0) retryPrompt = roleplayRetryPrompt(prompt, error.message);
      }
    }
    throw lastValidationError ?? new RoleplayValidationError('Roleplay reply failed validation.');
  } catch (error) {
    return errorResponse(error, 'Roleplay');
  }
}
