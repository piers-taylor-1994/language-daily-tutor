import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';
import { XP } from './game';
import { addDays, applyReview, todayISO } from './srs';
import type { Block, DeckCard, LessonMode, Phrase, Progress, Settings, SessionRecord, Summary, TargetLanguage } from './types';

// Progress lives in a local JSON file (data/progress.json), created on first write.
const FILE = path.join(process.cwd(), 'data', 'progress.json');

export const DEFAULT_SETTINGS: Settings = { level: 'beginner', speechLevel: 'casual', strict: false, targetLanguage: 'ko' };

function emptyProgress(): Progress {
  return {
    settings: { ...DEFAULT_SETTINGS },
    setupComplete: false,
    deck: [],
    patternsCovered: [],
    pieces: [],
    sessions: [],
    lastCompletedDate: null,
    streak: 0,
    xp: 0,
  };
}

export async function readProgress(): Promise<Progress> {
  try {
    const raw = JSON.parse(await fs.readFile(FILE, 'utf8'));
    return {
      ...emptyProgress(),
      ...raw,
      setupComplete: raw.setupComplete ?? true,
      settings: { ...DEFAULT_SETTINGS, ...raw.settings, targetLanguage: raw.settings?.targetLanguage === 'zh' ? 'zh' : 'ko' },
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyProgress();
    throw error;
  }
}

export function configureProgress(progress: Progress, targetLanguage: TargetLanguage) {
  progress.settings = { ...DEFAULT_SETTINGS, ...progress.settings, targetLanguage };
  progress.setupComplete = true;
}

// Writes are chained so two quick requests cannot overwrite each other.
let writeQueue: Promise<unknown> = Promise.resolve();

export function updateProgress(change: (progress: Progress) => void): Promise<Progress> {
  const run = writeQueue.then(async () => {
    const progress = await readProgress();
    change(progress);
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE, JSON.stringify(progress, null, 2));
    return progress;
  });
  writeQueue = run.catch(() => undefined);
  return run;
}

export function addCards(progress: Progress, phrases: Phrase[], source: DeckCard['source']) {
  const today = todayISO();
  for (const phrase of phrases) {
    if (!phrase.korean || progress.deck.some((card) => card.korean === phrase.korean)) continue;
    progress.deck.push({
      id: randomUUID(),
      korean: phrase.korean,
      english: phrase.english,
      romanization: phrase.romanization || undefined,
      emoji: phrase.emoji || undefined,
      mnemonic: phrase.mnemonic || undefined,
      box: 0,
      due: addDays(today, 1), // new cards first come back tomorrow
      reps: 0,
      lapses: 0,
      addedOn: today,
      source,
    });
  }
}

// Called once the learner finishes an intro quest, which means they practised the block.
export function addPiece(progress: Progress, block: Block) {
  if (progress.pieces.some((piece) => piece.korean === block.korean)) return;
  progress.pieces.push({ ...block, addedOn: todayISO() });
}

// Saves a correction the learner has approved. Returns an error message, or null on success.
export function editCard(progress: Progress, id: string, fields: Phrase): string | null {
  const card = progress.deck.find((c) => c.id === id);
  if (!card) return 'Card not found.';
  // Korean is the key the deck dedupes on, so a clash with another card is refused.
  if (fields.korean !== card.korean && progress.deck.some((c) => c.korean === fields.korean)) {
    return 'Another card already uses that Korean.';
  }
  Object.assign(card, {
    korean: fields.korean,
    english: fields.english,
    romanization: fields.romanization || undefined,
    emoji: fields.emoji || undefined,
    mnemonic: fields.mnemonic || undefined,
  });
  return null;
}

export function recordReview(progress: Progress, id: string, remembered: boolean) {
  recordActivity(progress);
  progress.deck = progress.deck.map((card) => (card.id === id ? applyReview(card, remembered) : card));
  if (remembered) progress.xp += XP.review;
}

// Count meaningful practice, not just sessions that reach the final summary.
export function recordActivity(progress: Progress, today = todayISO()) {
  if (progress.lastCompletedDate === today) return;
  progress.streak = progress.lastCompletedDate === addDays(today, -1) ? progress.streak + 1 : 1;
  progress.lastCompletedDate = today;
}

export function finishSession(
  progress: Progress,
  record: {
    mode?: LessonMode;
    patternTitle: string;
    patternKorean: string;
    patternEnglish: string;
    summary: Summary;
    drillsCorrect: number;
    drillsTotal: number;
    xp: number;
  },
) {
  const today = todayISO();
  recordActivity(progress, today);
  const session: SessionRecord = { date: today, targetLanguage: progress.settings.targetLanguage, ...record };
  progress.sessions = [...progress.sessions, session].slice(-60);
  progress.xp += record.xp;
  if (!progress.patternsCovered.includes(record.patternTitle)) {
    progress.patternsCovered.push(record.patternTitle);
  }
}
