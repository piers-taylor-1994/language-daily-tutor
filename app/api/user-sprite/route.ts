import { NextResponse } from 'next/server';
import { readUserSprite, updateUserSprite } from '@/lib/user-sprite-store';

export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.json(await readUserSprite());
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const incoming = body?.appearance ?? body;
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    return NextResponse.json({ error: 'appearance must be an object.' }, { status: 400 });
  }
  const saved = await updateUserSprite((current) => ({
    ...current,
    ...(incoming as Record<string, unknown>),
  }));
  return NextResponse.json(saved);
}
