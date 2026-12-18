import { NextResponse } from 'next/server';
import { askJson, errorResponse } from '@/lib/openai';
import { summaryPrompt } from '@/lib/ai-prompts';
import { readProgress } from '@/lib/progress';
import { list, phrase, str, targetText } from '@/lib/validate';
import type { ChatTurn, DrillResult, MessageFeedback, Summary } from '@/lib/types';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const patternTitle = str(body?.pattern?.title);
  if (!patternTitle) return NextResponse.json({ error: 'pattern is required.' }, { status: 400 });

  const transcript = list(body.transcript)
    .map((turn: any) => ({ role: turn?.role, text: str(turn?.text) }) as ChatTurn)
    .filter((turn) => turn.text)
    .map((turn) => `${turn.role === 'teacher' ? 'Teacher' : 'Learner'}: ${turn.text}`)
    .join('\n');
  const feedbacks = list(body.feedbacks) as MessageFeedback[];
  const drills = (body.drills ?? {}) as Partial<DrillResult>;

  try {
    const progress = await readProgress();
    const prompt = summaryPrompt({
      settings: progress.settings,
      pattern: { title: patternTitle, target: targetText(body.pattern), english: str(body.pattern.english) },
      drills,
      transcript,
      feedbacks,
    });
    const raw = await askJson<any>(prompt);
    const summary: Summary = {
      wentWell: str(raw?.wentWell),
      toFix: str(raw?.toFix),
      remember: str(raw?.remember),
      phrases: list(raw?.phrases).map(phrase).filter((p) => p.target && p.english).slice(0, 3),
    };
    return NextResponse.json(summary);
  } catch (error) {
    return errorResponse(error, 'Summary');
  }
}
