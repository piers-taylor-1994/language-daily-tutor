import { NextResponse } from 'next/server';
import { readStages } from '@/lib/curriculum-file';
import { generatePathways } from '@/lib/pathway-generation';
import { errorResponse } from '@/lib/openai';
import { readProgress } from '@/lib/progress';

export const runtime = 'nodejs';

const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

async function preview(request = '') {
  const progress = await readProgress();
  const stages = await readStages(progress.settings.targetLanguage);
  return generatePathways(progress, stages, request.slice(0, 300), true);
}

export async function GET() {
  try {
    return NextResponse.json(await preview());
  } catch (error) {
    return errorResponse(error, 'Pathway preview generation');
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    return NextResponse.json(await preview(str(body?.request)));
  } catch (error) {
    return errorResponse(error, 'Pathway preview generation');
  }
}
