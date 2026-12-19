import { NextResponse } from 'next/server';
import { getPatchNotes, markPatchNotesSeen } from '@/lib/patch-notes';

export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.json(await getPatchNotes());
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const versions = Array.isArray(body?.versions)
    ? body.versions.filter((version: unknown): version is string => typeof version === 'string')
    : undefined;
  const seenVersions = await markPatchNotesSeen(versions);
  return NextResponse.json({ ok: true, seenVersions });
}
