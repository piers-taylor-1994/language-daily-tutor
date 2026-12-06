import { NextResponse } from 'next/server';
import { ROLEPLAY_MODEL, askJson, errorResponse } from '@/lib/openai';
import { roleplayPrompt } from '@/lib/ai-prompts';
import { readProgress } from '@/lib/progress';
import { list, str, targetText } from '@/lib/validate';
import type { ChatTurn, MessageFeedback, RoleplayReply } from '@/lib/types';

export const runtime = 'nodejs';

function validateReply(raw: any, hadLearnerMessage: boolean): RoleplayReply {
  const reply = { target: targetText(raw?.reply), english: str(raw?.reply?.english) };
  if (!reply.target) throw new Error('Roleplay reply was empty.');

  let feedback: MessageFeedback | null = null;
  if (hadLearnerMessage && raw?.feedback && typeof raw.feedback === 'object') {
    const severity = ['good', 'awkward', 'incorrect'].includes(raw.feedback.severity)
      ? raw.feedback.severity as MessageFeedback['severity']
      : (raw.feedback.ok === true ? 'good' : 'incorrect');
    feedback = {
      ok: severity !== 'incorrect',
      severity,
      target: targetText(raw.feedback),
      note: str(raw.feedback.note),
      english: str(raw.feedback.english),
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

    return NextResponse.json(validateReply(await askJson<any>(prompt, ROLEPLAY_MODEL), Boolean(learnerMessage)));
  } catch (error) {
    return errorResponse(error, 'Roleplay');
  }
}
