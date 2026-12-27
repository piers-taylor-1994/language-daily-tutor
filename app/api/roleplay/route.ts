import { NextResponse } from 'next/server';
import { ROLEPLAY_MODEL, askJson, errorResponse } from '@/lib/openai';
import { roleplayPrompt, roleplayRetryPrompt } from '@/lib/ai-prompts';
import { readProgress } from '@/lib/progress';
import { hasTargetScript, languageDefinition, scriptPattern, type LanguageCode } from '@/lib/languages';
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
    }) as ChatTurn)
    .filter((turn) => turn.text)
    .slice(-12);
  const learnerMessage = str(body.learnerMessage).slice(0, 300);

  try {
    const progress = await readProgress();
    const transcript = history
      .map((turn) => `${turn.role === 'teacher' ? 'Teacher' : 'Learner'}: ${turn.text}`)
      .join('\n') || '(the conversation has just started; you speak first)';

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
    });

    let retryPrompt = prompt;
    let lastValidationError: Error | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const raw = await askJson<any>(retryPrompt, ROLEPLAY_MODEL);
        return NextResponse.json(validateReply(raw, Boolean(learnerMessage), progress.settings.targetLanguage));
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
