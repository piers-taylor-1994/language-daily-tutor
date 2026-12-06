import { NextResponse } from 'next/server';
import { readStages } from '@/lib/curriculum-file';
import { allBlocks } from '@/lib/path';
import { addCards, addPiece, configureProgress, DEFAULT_SETTINGS, editCard, finishSession, readProgress, recordActivity, recordReview, updateProgress } from '@/lib/progress';
import { phrase, str } from '@/lib/validate';
import type { Level, LessonMode, Settings, SpeechLevel, Summary } from '@/lib/types';

export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.json(await readProgress());
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);

  switch (body?.action) {
    case 'setup': {
      if (!['ko', 'zh'].includes(body.targetLanguage)) return NextResponse.json({ error: 'Choose Korean or Mandarin Chinese.' }, { status: 400 });
      return NextResponse.json(await updateProgress((p) => configureProgress(p, body.targetLanguage)));
    }
    case 'activity':
      return NextResponse.json(await updateProgress((p) => recordActivity(p)));

    case 'settings': {
      const incoming = body.settings ?? {};
      const levels: Level[] = ['beginner', 'elementary', 'intermediate'];
      const speechLevels: SpeechLevel[] = ['polite', 'casual'];
      const settings: Settings = {
        level: levels.includes(incoming.level) ? incoming.level : DEFAULT_SETTINGS.level,
        speechLevel: speechLevels.includes(incoming.speechLevel) ? incoming.speechLevel : DEFAULT_SETTINGS.speechLevel,
        strict: incoming.strict === true,
        targetLanguage: incoming.targetLanguage === 'zh' ? 'zh' : 'ko',
      };
      return NextResponse.json(await updateProgress((p) => { p.settings = settings; }));
    }

    case 'review': {
      const id = str(body.id);
      if (!id) return NextResponse.json({ error: 'id is required.' }, { status: 400 });
      return NextResponse.json(await updateProgress((p) => recordReview(p, id, body.remembered === true)));
    }

    case 'add-cards': {
      const cards = (Array.isArray(body.cards) ? body.cards : [])
        .map((c: unknown) => phrase(c))
        .filter((c: { korean: string; english: string }) => c.korean && c.english);
      const source = ['lesson', 'roleplay', 'summary', 'game'].includes(body.source) ? body.source : 'lesson';
      return NextResponse.json(await updateProgress((p) => addCards(p, cards, source)));
    }

    case 'edit-card': {
      // Only called after the learner approves a proposed correction.
      const fields = phrase(body.card);
      const id = str(body.id);
      if (!id || !fields.korean || !fields.english) return NextResponse.json({ error: 'id, korean and english are required.' }, { status: 400 });
      const result: { error: string | null } = { error: null };
      const progress = await updateProgress((p) => {
        result.error = editCard(p, id, fields);
      });
      if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
      return NextResponse.json(progress);
    }

    case 'add-piece': {
      // Only blocks from the course file can be added, so the client cannot invent pieces.
      const progress = await readProgress();
      const block = allBlocks(await readStages(progress.settings.targetLanguage)).find((b) => b.korean === str(body.korean));
      if (!block) return NextResponse.json({ error: 'Unknown building block.' }, { status: 400 });
      return NextResponse.json(await updateProgress((p) => addPiece(p, block)));
    }

    case 'finish-session': {
      const record = body.record ?? {};
      const summary = (record.summary ?? {}) as Summary;
      const patternTitle = str(record.patternTitle);
      if (!patternTitle) return NextResponse.json({ error: 'patternTitle is required.' }, { status: 400 });
      const modes: LessonMode[] = ['intro', 'puzzle'];
      return NextResponse.json(
        await updateProgress((p) =>
          finishSession(p, {
            mode: modes.includes(record.mode) ? record.mode : undefined,
            patternTitle,
            patternKorean: str(record.patternKorean),
            patternEnglish: str(record.patternEnglish),
            summary,
            drillsCorrect: Number(record.drillsCorrect) || 0,
            drillsTotal: Number(record.drillsTotal) || 0,
            xp: Math.max(0, Math.round(Number(record.xp) || 0)),
          }),
        ),
      );
    }

    default:
      return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  }
}
