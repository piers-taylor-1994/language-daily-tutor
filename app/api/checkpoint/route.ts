import { NextResponse } from 'next/server';
import {
  applyCheckpointCompletion,
  applyCheckpointSkip,
  buildCheckpoint,
  buildFollowUp,
  checkpointStatus,
  normalizeCheckpointAnswers,
  normalizeCheckpointSnoozeDays,
} from '@/lib/checkpoint';
import { readProgress, recordActivity, updateProgress } from '@/lib/progress';
import type { CheckpointWeakBatch } from '@/lib/types';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));

  switch (body?.action) {
    case 'start': {
      const progress = await readProgress();
      const status = checkpointStatus(progress);
      if (!status.due) return NextResponse.json({ error: 'No checkpoint is due yet.' }, { status: 409 });
      if (status.savedCount < 10) {
        return NextResponse.json({ error: 'Checkpoints need at least 10 distinct saved words or phrases.' }, { status: 409 });
      }
      const checkpoint = buildCheckpoint(progress, progress.settings.targetLanguage);
      if (!checkpoint.drills.length) return NextResponse.json({ error: 'Could not build a checkpoint yet.' }, { status: 409 });
      return NextResponse.json(checkpoint);
    }

    case 'follow-up': {
      const answers = normalizeCheckpointAnswers(body.answers);
      const progress = await readProgress();
      const next = buildFollowUp(progress, progress.settings.targetLanguage, answers);
      return NextResponse.json({ drill: next?.drill ?? null, word: next?.word });
    }

    case 'complete': {
      const answers = normalizeCheckpointAnswers(body.answers);
      const result: { weakBatches: CheckpointWeakBatch[] } = { weakBatches: [] };
      const progress = await updateProgress((p) => {
        result.weakBatches = applyCheckpointCompletion(p, answers);
        recordActivity(p);
      });
      return NextResponse.json({ progress, weakBatches: result.weakBatches });
    }

    case 'skip': {
      const days = normalizeCheckpointSnoozeDays(body.days);
      if (days === null) return NextResponse.json({ error: 'Choose a valid skip delay.' }, { status: 400 });
      const current = await readProgress();
      if (!checkpointStatus(current).due) return NextResponse.json({ error: 'No checkpoint is due yet.' }, { status: 409 });
      const progress = await updateProgress((p) => applyCheckpointSkip(p, days));
      return NextResponse.json(progress);
    }

    default:
      return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  }
}
