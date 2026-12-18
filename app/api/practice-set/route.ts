import { NextResponse } from 'next/server';
import { buildPracticeSet, MAX_PRACTICE_WORDS, MIN_PRACTICE_WORDS } from '@/lib/practice';
import { readProgress } from '@/lib/progress';
import { str } from '@/lib/validate';
import type { Phrase } from '@/lib/types';

export const runtime = 'nodejs';

// Builds a practice set from words or phrases the learner already owns. Only
// saved deck cards and learned path blocks are accepted, so the client cannot
// invent items.
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { targets?: unknown };
    const targets = [...new Set(
      (Array.isArray(body.targets) ? body.targets : [])
        .map((target: unknown) => str(target))
        .filter((target: string) => Boolean(target)),
    )];
    if (targets.length < MIN_PRACTICE_WORDS) {
      return NextResponse.json({ error: 'Choose at least one item.' }, { status: 400 });
    }
    if (targets.length > MAX_PRACTICE_WORDS) {
      return NextResponse.json({ error: `Choose at most ${MAX_PRACTICE_WORDS} items.` }, { status: 400 });
    }

    const progress = await readProgress();
    const pool = [...progress.deck, ...progress.pieces];
    const words: Phrase[] = [];
    const missing: string[] = [];
    for (const target of targets) {
      const match = pool.find((item) => item.target === target);
      if (!match) {
        missing.push(target);
        continue;
      }
      if (words.some((word) => word.target === match.target)) continue;
      words.push({
        target: match.target,
        english: match.english,
        romanization: match.romanization,
        emoji: match.emoji,
        mnemonic: match.mnemonic,
      });
    }
    if (missing.length) {
      return NextResponse.json({ error: `These items are no longer in your library: ${missing.join(', ')}` }, { status: 400 });
    }
    if (words.length < MIN_PRACTICE_WORDS) {
      return NextResponse.json({ error: 'Choose at least one item.' }, { status: 400 });
    }

    // For a single chosen phrase, draw multiple-choice distractors from the
    // learner's other known phrases. For a set, keep choices inside the set.
    const distractors = words.length >= 2 ? words : pool;
    const drills = buildPracticeSet(words, progress.settings.targetLanguage, 0, distractors);
    return NextResponse.json({ words, drills });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
