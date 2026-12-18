import { NextResponse } from 'next/server';
import { askJson, errorResponse, MODEL } from '@/lib/openai';
import { fixCardPrompt } from '@/lib/ai-prompts';
import { readProgress } from '@/lib/progress';
import { phrase, str } from '@/lib/validate';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const card = phrase(body?.card);
  const correction = str(body?.correction).slice(0, 300);
  if (!card.target || !card.english || !correction) {
    return NextResponse.json({ error: 'card and correction are required.' }, { status: 400 });
  }

  try {
    const progress = await readProgress();
    const prompt = fixCardPrompt({ settings: progress.settings, card, correction });
    const raw = await askJson<any>(prompt, MODEL);
    const verdict = raw?.verdict === 'fix' ? 'fix' : 'keep';
    const proposal = phrase(raw);
    if (verdict === 'fix' && (!proposal.target || !proposal.english)) {
      throw new Error('Correction was incomplete.');
    }
    return NextResponse.json({
      verdict,
      target: verdict === 'fix' ? proposal.target : card.target,
      english: verdict === 'fix' ? proposal.english : card.english,
      mnemonic: verdict === 'fix' ? proposal.mnemonic : card.mnemonic,
      explanation: str(raw?.explanation),
    });
  } catch (error) {
    return errorResponse(error, 'Fix card');
  }
}
