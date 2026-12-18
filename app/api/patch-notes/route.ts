import { NextResponse } from 'next/server';
import { getPatchNotes, markPatchNotesSeen } from '@/lib/patch-notes';

export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.json(await getPatchNotes());
}

export async function POST() {
  const version = await markPatchNotesSeen();
  return NextResponse.json({ ok: true, version });
}
