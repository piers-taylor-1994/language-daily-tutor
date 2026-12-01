import { NextResponse } from 'next/server';
import { askJson, errorResponse } from '@/lib/openai';
import { helpPrompt } from '@/lib/ai-prompts';
import { readProgress } from '@/lib/progress';
import { list, str } from '@/lib/validate';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const question = str(body?.question).slice(0, 500);
  if (!question) return NextResponse.json({ error: 'question is required.' }, { status: 400 });

  try {
    const progress = await readProgress();
    const history = list(body?.history).map((turn: any) => `${turn?.role === 'assistant' ? 'Tutor' : 'Learner'}: ${str(turn?.text)}`).filter(Boolean).slice(-10).join('\n');
    const answer = await askJson<{ answer?: unknown }>(helpPrompt({ settings: progress.settings, history, question }));
    const text = str(answer.answer);
    if (!text) throw new Error('Tutor response was empty.');
    return NextResponse.json({ answer: text });
  } catch (error) {
    return errorResponse(error, 'Tutor help');
  }
}
