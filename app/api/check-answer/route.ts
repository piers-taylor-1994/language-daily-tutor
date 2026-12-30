import { NextResponse } from 'next/server';
import { askJson, errorResponse } from '@/lib/openai';
import { readProgress } from '@/lib/progress';
import { checkAnswerPrompt } from '@/lib/ai-prompts';
import { str } from '@/lib/validate';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const guess = str(body?.guess).slice(0, 300);
  const answer = str(body?.answer);
  const prompt = str(body?.prompt);
  const direction = body?.direction === 'english' ? 'english' : 'target';
  const source = str(body?.source);
  if (!guess || !answer || !prompt) return NextResponse.json({ error: 'guess, answer and prompt are required.' }, { status: 400 });

  try {
    const progress = await readProgress();
    const result = await askJson<{ ok?: unknown; note?: unknown; answer?: unknown }>(checkAnswerPrompt({
      settings: progress.settings,
      prompt,
      answer,
      guess,
      direction,
      source,
    }));
    return NextResponse.json({ ok: result.ok === true, note: str(result.note), answer: str(result.answer) || answer });
  } catch (error) {
    return errorResponse(error, 'Answer check');
  }
}
