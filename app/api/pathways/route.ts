import { NextResponse } from 'next/server';
import { readStages } from '@/lib/curriculum-file';
import { generatePathways } from '@/lib/pathway-generation';
import { pathStatus } from '@/lib/path';
import { errorResponse } from '@/lib/openai';
import { readProgress } from '@/lib/progress';

export const runtime = 'nodejs';

const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const progress = await readProgress();
    const stages = await readStages(progress.settings.targetLanguage);
    if (!pathStatus(stages, progress.pieces).complete) {
      return NextResponse.json({ error: 'Finish your current pathway before choosing what comes next.' }, { status: 409 });
    }

    const result = await generatePathways(progress, stages, str(body?.request).slice(0, 300));
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, 'Pathway generation');
  }
}
