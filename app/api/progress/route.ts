import { NextResponse } from 'next/server';
import { normalizeCheckpointEvery, refreshCheckpointDue } from '@/lib/checkpoint';
import { readStages } from '@/lib/curriculum-file';
import { writeSelectedLanguage } from '@/lib/language-store';
import { isEnabledLanguage } from '@/lib/languages';
import { allBlocks } from '@/lib/path';
import { addCards, addPiece, configureProgress, DEFAULT_SETTINGS, editCard, finishSession, readProgress, recordActivity, recordReview, updateProgress } from '@/lib/progress';
import { normalizeSpeechRate } from '@/lib/speech-rate';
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
      if (!isEnabledLanguage(body.targetLanguage)) return NextResponse.json({ error: 'Choose one of the available languages.' }, { status: 400 });
      const language = body.targetLanguage;
      const progress = await updateProgress((p) => configureProgress(p, language), language);
      await writeSelectedLanguage(progress.settings.targetLanguage);
      return NextResponse.json(progress);
    }
    case 'activity':
      return NextResponse.json(await updateProgress((p) => recordActivity(p)));

    case 'settings': {
      const current = await readProgress();
      const incoming = body.settings ?? {};
      const levels: Level[] = ['beginner', 'elementary', 'intermediate'];
      const speechLevels: SpeechLevel[] = ['polite', 'casual'];
      const requested = isEnabledLanguage(incoming.targetLanguage) ? incoming.targetLanguage : current.settings.targetLanguage;
      const settings: Settings = {
        level: levels.includes(incoming.level) ? incoming.level : DEFAULT_SETTINGS.level,
        speechLevel: speechLevels.includes(incoming.speechLevel) ? incoming.speechLevel : DEFAULT_SETTINGS.speechLevel,
        strict: incoming.strict === true,
        speechVoice: str(incoming.speechVoice).slice(0, 500),
        speechRate: normalizeSpeechRate(incoming.speechRate),
        tutorSpeechEnabled: typeof incoming.tutorSpeechEnabled === 'boolean' ? incoming.tutorSpeechEnabled : current.settings.tutorSpeechEnabled,
        learnerSpeechEnabled: typeof incoming.learnerSpeechEnabled === 'boolean' ? incoming.learnerSpeechEnabled : current.settings.learnerSpeechEnabled,
        learnerSpeechVoice: incoming.learnerSpeechVoice === undefined ? current.settings.learnerSpeechVoice : str(incoming.learnerSpeechVoice).slice(0, 500),
        learnerSpeechRate: incoming.learnerSpeechRate === undefined ? current.settings.learnerSpeechRate : normalizeSpeechRate(incoming.learnerSpeechRate),
        checkpointEvery: normalizeCheckpointEvery(incoming.checkpointEvery ?? current.settings.checkpointEvery),
        targetLanguage: requested,
      };
      if (requested !== current.settings.targetLanguage) {
        const progress = await updateProgress((p) => {
          p.settings = settings;
          p.setupComplete = true;
          refreshCheckpointDue(p);
        }, requested);
        await writeSelectedLanguage(requested);
        return NextResponse.json(progress);
      }
      return NextResponse.json(await updateProgress((p) => {
        p.settings = settings;
        refreshCheckpointDue(p);
      }));
    }

    case 'review': {
      const id = str(body.id);
      if (!id) return NextResponse.json({ error: 'id is required.' }, { status: 400 });
      return NextResponse.json(await updateProgress((p) => recordReview(p, id, body.remembered === true)));
    }

    case 'add-cards': {
      const cards = (Array.isArray(body.cards) ? body.cards : [])
        .map((c: unknown) => phrase(c))
        .filter((c: { target: string; english: string }) => c.target && c.english);
      const source = ['lesson', 'roleplay', 'summary', 'game'].includes(body.source) ? body.source : 'lesson';
      const sessionId = str(body.sessionId).slice(0, 100) || undefined;
      return NextResponse.json(await updateProgress((p) => addCards(p, cards, source, sessionId)));
    }

    case 'edit-card': {
      // Only called after the learner approves a proposed correction.
      const fields = phrase(body.card);
      const id = str(body.id);
      if (!id || !fields.target || !fields.english) return NextResponse.json({ error: 'id, target and english are required.' }, { status: 400 });
      const result: { error: string | null } = { error: null };
      const progress = await updateProgress((p) => {
        result.error = editCard(p, id, fields);
      });
      if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
      return NextResponse.json(progress);
    }

    case 'add-piece': {
      // Only blocks from the active language's curriculum can be added, so the client cannot invent pieces.
      const progress = await readProgress();
      const requested = str(body.target) || str(body.korean);
      const block = allBlocks(await readStages(progress.settings.targetLanguage)).find((b) => b.target === requested);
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
            patternTarget: str(record.patternTarget) || str(record.patternKorean),
            patternEnglish: str(record.patternEnglish),
            summary,
            drillsCorrect: Number(record.drillsCorrect) || 0,
            drillsTotal: Number(record.drillsTotal) || 0,
            xp: Math.max(0, Math.round(Number(record.xp) || 0)),
            sessionId: str(record.sessionId).slice(0, 100) || undefined,
          }),
        ),
      );
    }

    default:
      return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  }
}
