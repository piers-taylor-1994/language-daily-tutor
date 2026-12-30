import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';
import { DEFAULT_CHECKPOINT_EVERY, normalizeCheckpointEvery, recordCheckpointLesson } from './checkpoint';
import { XP } from './game';
import { DEFAULT_LANGUAGE, isLanguageCode, resolveLanguage, type LanguageCode } from './languages';
import { readLanguageRecord, writeSelectedLanguage } from './language-store';
import { addDays, applyReview, todayISO } from './srs';
import { DEFAULT_SPEECH_RATE, normalizeSpeechRate } from './speech-rate';
import type { Block, DeckCard, Level, LessonMode, Phrase, Piece, Progress, SessionRecord, Settings, Summary, TargetLanguage } from './types';
import { str, targetText } from './validate';

// Each language keeps its own progress, so decks, pieces, sessions, and XP never mix.
const DATA_DIR = path.join(process.cwd(), 'data');
const LANGUAGES_DIR = path.join(DATA_DIR, 'languages');

export const DEFAULT_SETTINGS: Settings = { level: 'beginner', speechLevel: 'casual', strict: false, speechVoice: '', speechRate: DEFAULT_SPEECH_RATE, tutorSpeechEnabled: true, learnerSpeechEnabled: true, learnerSpeechVoice: '', learnerSpeechRate: DEFAULT_SPEECH_RATE, checkpointEvery: DEFAULT_CHECKPOINT_EVERY, targetLanguage: DEFAULT_LANGUAGE };

function progressFile(language: LanguageCode) {
  return path.join(LANGUAGES_DIR, language, 'progress.json');
}

function emptyProgress(language: LanguageCode = DEFAULT_SETTINGS.targetLanguage): Progress {
  return {
    settings: { ...DEFAULT_SETTINGS, targetLanguage: language },
    setupComplete: false,
    placementComplete: false,
    deck: [],
    patternsCovered: [],
    pieces: [],
    sessions: [],
    lastCompletedDate: null,
    streak: 0,
    xp: 0,
    checkpointLessons: 0,
    checkpointDue: false,
    checkpointSnoozedUntil: null,
    checkpointRecent: [],
    checkpointRetests: [],
  };
}

function normalizePhrase(raw: any): Phrase | null {
  const target = targetText(raw);
  const english = str(raw?.english);
  if (!target || !english) return null;
  return {
    target,
    english,
    romanization: str(raw?.romanization) || undefined,
    emoji: str(raw?.emoji) || undefined,
    mnemonic: str(raw?.mnemonic) || undefined,
  };
}

function normalizeCard(raw: any, language: LanguageCode): DeckCard | null {
  const phrase = normalizePhrase(raw);
  if (!phrase) return null;
  const due = str(raw?.due) || todayISO();
  return {
    ...phrase,
    id: str(raw?.id) || randomUUID(),
    box: Number.isFinite(Number(raw?.box)) ? Number(raw.box) : 0,
    due,
    reps: Number(raw?.reps) || 0,
    lapses: Number(raw?.lapses) || 0,
    addedOn: str(raw?.addedOn) || todayISO(),
    source: ['lesson', 'roleplay', 'summary', 'game'].includes(raw?.source) ? raw.source : 'lesson',
    sessionId: str(raw?.sessionId).slice(0, 100) || undefined,
  };
}

function normalizePiece(raw: any): Piece | null {
  const phrase = normalizePhrase(raw);
  if (!phrase) return null;
  const kinds = ['pronoun', 'noun', 'word', 'stem', 'verb', 'particle', 'form'];
  return {
    ...phrase,
    kind: kinds.includes(raw?.kind) ? raw.kind : 'word',
    addedOn: str(raw?.addedOn) || todayISO(),
  };
}

function normalizeSummary(raw: any): Summary {
  const summary = raw ?? {};
  return {
    wentWell: str(summary.wentWell),
    toFix: str(summary.toFix),
    remember: str(summary.remember),
    phrases: (Array.isArray(summary.phrases) ? summary.phrases : []).map(normalizePhrase).filter((phrase: Phrase | null): phrase is Phrase => phrase !== null),
  };
}

function normalizeSession(raw: any, language: LanguageCode): SessionRecord | null {
  const patternTitle = str(raw?.patternTitle);
  if (!patternTitle) return null;
  const modes = ['intro', 'puzzle'];
  return {
    id: str(raw?.id).slice(0, 100) || undefined,
    date: str(raw?.date) || todayISO(),
    targetLanguage: resolveLanguage(raw?.targetLanguage, language),
    mode: modes.includes(raw?.mode) ? raw.mode : undefined,
    patternTitle,
    patternTarget: str(raw?.patternTarget) || str(raw?.patternKorean) || undefined,
    patternEnglish: str(raw?.patternEnglish) || undefined,
    summary: normalizeSummary(raw?.summary),
    drillsCorrect: Number(raw?.drillsCorrect) || 0,
    drillsTotal: Number(raw?.drillsTotal) || 0,
    xp: Number(raw?.xp) || 0,
  };
}

function stringList(value: unknown): string[] {
  return [...new Set((Array.isArray(value) ? value : []).map(str).filter(Boolean))];
}

function normalizeProgress(raw: any, language: LanguageCode): Progress {
  const checkpointEvery = normalizeCheckpointEvery(raw?.settings?.checkpointEvery);
  const hasCheckpointState = !!raw && ['checkpointLessons', 'checkpointDue', 'checkpointSnoozedUntil', 'checkpointRecent', 'checkpointRetests']
    .some((key) => Object.prototype.hasOwnProperty.call(raw, key));
  // Existing learners with saved progress get a checkpoint immediately; later ones follow the interval.
  const legacyDue = !!raw && raw.setupComplete !== false && !hasCheckpointState;
  const checkpointLessons = Number.isFinite(Number(raw?.checkpointLessons))
    ? Math.max(0, Math.round(Number(raw.checkpointLessons)))
    : legacyDue ? checkpointEvery : 0;
  return {
    ...emptyProgress(language),
    setupComplete: raw?.setupComplete ?? true,
    // Older progress files predate placement, so existing learners skip it.
    placementComplete: raw?.placementComplete ?? raw?.setupComplete ?? true,
    settings: {
      level: ['beginner', 'elementary', 'intermediate'].includes(raw?.settings?.level) ? raw.settings.level : DEFAULT_SETTINGS.level,
      speechLevel: ['polite', 'casual'].includes(raw?.settings?.speechLevel) ? raw.settings.speechLevel : DEFAULT_SETTINGS.speechLevel,
      strict: raw?.settings?.strict === true,
      speechVoice: str(raw?.settings?.speechVoice),
      speechRate: normalizeSpeechRate(raw?.settings?.speechRate),
      tutorSpeechEnabled: raw?.settings?.tutorSpeechEnabled !== false,
      learnerSpeechEnabled: raw?.settings?.learnerSpeechEnabled !== false,
      learnerSpeechVoice: str(raw?.settings?.learnerSpeechVoice).slice(0, 500),
      learnerSpeechRate: normalizeSpeechRate(raw?.settings?.learnerSpeechRate),
      checkpointEvery,
      targetLanguage: language,
    },
    deck: (Array.isArray(raw?.deck) ? raw.deck : []).map((card: any) => normalizeCard(card, language)).filter((card: DeckCard | null): card is DeckCard => card !== null),
    patternsCovered: (Array.isArray(raw?.patternsCovered) ? raw.patternsCovered : []).map(str).filter(Boolean),
    pieces: (Array.isArray(raw?.pieces) ? raw.pieces : []).map(normalizePiece).filter((piece: Piece | null): piece is Piece => piece !== null),
    sessions: (Array.isArray(raw?.sessions) ? raw.sessions : []).map((session: any) => normalizeSession(session, language)).filter((session: SessionRecord | null): session is SessionRecord => session !== null).slice(-60),
    lastCompletedDate: str(raw?.lastCompletedDate) || null,
    streak: Number(raw?.streak) || 0,
    xp: Number(raw?.xp) || 0,
    checkpointLessons,
    checkpointDue: raw?.checkpointDue === true || legacyDue || checkpointLessons >= checkpointEvery,
    checkpointSnoozedUntil: str(raw?.checkpointSnoozedUntil) || null,
    checkpointRecent: stringList(raw?.checkpointRecent).slice(-40),
    checkpointRetests: stringList(raw?.checkpointRetests).slice(-60),
  };
}

async function readJson(file: string): Promise<any | null> {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' || error instanceof SyntaxError) return null;
    throw error;
  }
}

// Only data/ is treated as the legacy location. Other folders, including
// data_kr/ or data_ch/, are deliberately ignored so they cannot be migrated
// back in when the learner wants a fresh start.
async function legacyProgressFiles(): Promise<string[]> {
  return [path.join(DATA_DIR, 'progress.json')];
}

async function legacyProgressFor(language: LanguageCode): Promise<{ file: string; raw: any } | null> {
  for (const file of await legacyProgressFiles()) {
    const raw = await readJson(file);
    if (!raw) continue;
    const saved = raw?.settings?.targetLanguage;
    if (saved === undefined ? language === DEFAULT_LANGUAGE : resolveLanguage(saved) === language) return { file, raw };
  }
  return null;
}

type LanguageCandidate = {
  language: LanguageCode;
  hasProgress: boolean;
  setupComplete: boolean;
  activity: string;
  modified: number;
};

async function fileModified(file: string): Promise<number> {
  try {
    return (await fs.stat(file)).mtimeMs;
  } catch {
    return 0;
  }
}

function lastActivity(raw: any): string {
  const sessions = Array.isArray(raw?.sessions) ? raw.sessions : [];
  const lastSession = sessions.length ? str(sessions[sessions.length - 1]?.date) : '';
  return str(raw?.lastCompletedDate) || lastSession;
}

function newestCandidate(candidates: LanguageCandidate[]): LanguageCode | null {
  return candidates.sort((a, b) =>
    Number(b.hasProgress) - Number(a.hasProgress)
    || Number(b.setupComplete) - Number(a.setupComplete)
    || b.activity.localeCompare(a.activity)
    || b.modified - a.modified,
  )[0]?.language ?? null;
}

// Older installs did not always write data/language.json. When it is missing,
// inspect the per-language files and the legacy data/progress.json so the
// active language can be recovered without asking the learner to choose again.
async function inferLanguageFromData(): Promise<LanguageCode | null> {
  const candidates: LanguageCandidate[] = [];
  try {
    const entries = await fs.readdir(LANGUAGES_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || !isLanguageCode(entry.name)) continue;
      const progressPath = path.join(LANGUAGES_DIR, entry.name, 'progress.json');
      const curriculumPath = path.join(LANGUAGES_DIR, entry.name, 'curriculum.json');
      const progress = await readJson(progressPath);
      if (progress) {
        candidates.push({
          language: entry.name,
          hasProgress: true,
          setupComplete: progress.setupComplete === true,
          activity: lastActivity(progress),
          modified: await fileModified(progressPath),
        });
      } else {
        const modified = await fileModified(curriculumPath);
        if (modified) candidates.push({ language: entry.name, hasProgress: false, setupComplete: false, activity: '', modified });
      }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }

  const fromLanguages = newestCandidate(candidates);
  if (fromLanguages) return fromLanguages;

  const legacy = await readJson(path.join(DATA_DIR, 'progress.json'));
  if (legacy) {
    return isLanguageCode(legacy?.settings?.targetLanguage)
      ? legacy.settings.targetLanguage
      : DEFAULT_LANGUAGE;
  }
  return null;
}

async function readLanguageRecordOrLegacy(): Promise<LanguageCode> {
  const record = await readLanguageRecord();
  if (record) return record.language;

  const inferred = await inferLanguageFromData();
  if (!inferred) return DEFAULT_LANGUAGE;

  try {
    await writeSelectedLanguage(inferred);
  } catch (error) {
    console.warn('Could not write data/language.json:', error);
  }
  return inferred;
}

async function writeProgress(progress: Progress) {
  const file = progressFile(progress.settings.targetLanguage);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, `${JSON.stringify(progress, null, 2)}\n`);
}

async function backupLegacyFile(file: string) {
  if (path.basename(path.dirname(file)) !== 'data') return;
  const backup = path.join(DATA_DIR, 'progress.backup-before-language-split.json');
  try {
    await fs.access(backup);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.copyFile(file, backup);
  }
}

export async function readProgress(language?: unknown): Promise<Progress> {
  const code = language === undefined ? await readLanguageRecordOrLegacy() : resolveLanguage(language);
  const raw = await readJson(progressFile(code));
  if (raw) return normalizeProgress(raw, code);

  const legacy = await legacyProgressFor(code);
  if (legacy) {
    await backupLegacyFile(legacy.file);
    const migrated = normalizeProgress(legacy.raw, code);
    await writeProgress(migrated);
    return migrated;
  }
  return emptyProgress(code);
}

export function configureProgress(progress: Progress, targetLanguage: TargetLanguage) {
  progress.settings = { ...DEFAULT_SETTINGS, ...progress.settings, targetLanguage };
  progress.setupComplete = true;
  // A language with no data starts with a short placement test.
  progress.placementComplete = false;
}

const LEVELS: Level[] = ['beginner', 'elementary', 'intermediate'];

// Saves the level found by the placement test and marks it complete.
export function completePlacement(progress: Progress, level: Level) {
  progress.settings.level = LEVELS.includes(level) ? level : DEFAULT_SETTINGS.level;
  progress.setupComplete = true;
  progress.placementComplete = true;
}

// Writes are chained so two quick requests cannot overwrite each other.
let writeQueue: Promise<unknown> = Promise.resolve();

export function updateProgress(change: (progress: Progress) => void, language?: unknown): Promise<Progress> {
  const run = writeQueue.then(async () => {
    const progress = await readProgress(language);
    change(progress);
    await writeProgress(progress);
    return progress;
  });
  writeQueue = run.catch(() => undefined);
  return run;
}

export function addCards(progress: Progress, phrases: Phrase[], source: DeckCard['source'], sessionId?: string) {
  const today = todayISO();
  for (const phrase of phrases) {
    if (!phrase.target || progress.deck.some((card) => card.target === phrase.target)) continue;
    progress.deck.push({
      id: randomUUID(),
      target: phrase.target,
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
      sessionId: sessionId || undefined,
    });
  }
}

// Called once the learner finishes an intro quest, which means they practised the block.
export function addPiece(progress: Progress, block: Block) {
  if (progress.pieces.some((piece) => piece.target === block.target)) return;
  progress.pieces.push({ ...block, addedOn: todayISO() });
}

// Saves a correction the learner has approved. Returns an error message, or null on success.
export function editCard(progress: Progress, id: string, fields: Phrase): string | null {
  const card = progress.deck.find((c) => c.id === id);
  if (!card) return 'Card not found.';
  // Target text is the key the deck dedupes on, so a clash with another card is refused.
  if (fields.target !== card.target && progress.deck.some((c) => c.target === fields.target)) {
    return 'Another card already uses that text.';
  }
  Object.assign(card, {
    target: fields.target,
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
    patternTarget: string;
    patternEnglish: string;
    summary: Summary;
    drillsCorrect: number;
    drillsTotal: number;
    xp: number;
    sessionId?: string;
  },
) {
  const today = todayISO();
  recordActivity(progress, today);
  const { sessionId, ...sessionRecord } = record;
  const session: SessionRecord = { id: sessionId, date: today, targetLanguage: progress.settings.targetLanguage, ...sessionRecord };
  progress.sessions = [...progress.sessions, session].slice(-60);
  progress.xp += record.xp;
  recordCheckpointLesson(progress);
  if (!progress.patternsCovered.includes(record.patternTitle)) {
    progress.patternsCovered.push(record.patternTitle);
  }
}
