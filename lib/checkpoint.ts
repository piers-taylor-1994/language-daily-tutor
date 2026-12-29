import { languageDefinition, type LanguageCode } from './languages';
import { shuffle } from './normalize';
import { addDays, todayISO } from './srs';
import type { CheckpointAnswer, CheckpointDrill, CheckpointPhase, CheckpointWeakBatch, DeckCard, Phrase, Progress } from './types';

export const DEFAULT_CHECKPOINT_EVERY = 3;
export const MIN_CHECKPOINT_EVERY = 1;
export const MAX_CHECKPOINT_EVERY = 10;
export const CHECKPOINT_BASELINE_COUNT = 10;
export const CHECKPOINT_MAX_FOLLOW_UPS = 4;
export const CHECKPOINT_MAX_RETESTS_IN_BASELINE = 4;
export const CHECKPOINT_SNOOZE_OPTIONS = [
  { days: 1, label: 'Tomorrow' },
  { days: 3, label: 'In 3 days' },
  { days: 7, label: 'In a week' },
] as const;
export const CHECKPOINT_SNOOZE_DAYS = CHECKPOINT_SNOOZE_OPTIONS.map((option) => option.days);

export function normalizeCheckpointEvery(value: unknown): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return DEFAULT_CHECKPOINT_EVERY;
  return Math.min(MAX_CHECKPOINT_EVERY, Math.max(MIN_CHECKPOINT_EVERY, n));
}

export function normalizeCheckpointSnoozeDays(value: unknown): number | null {
  const days = Number(value);
  return CHECKPOINT_SNOOZE_DAYS.some((allowed) => allowed === days) ? days : null;
}

export function uniqueDeckCards(deck: DeckCard[]): DeckCard[] {
  const seen = new Set<string>();
  return deck.filter((card) => {
    if (!card.target || !card.english || seen.has(card.target)) return false;
    seen.add(card.target);
    return true;
  });
}

export function checkpointStatus(progress: Progress, today = todayISO()) {
  const interval = normalizeCheckpointEvery(progress.settings.checkpointEvery);
  const savedCount = uniqueDeckCards(progress.deck).length;
  const thresholdReached = progress.checkpointDue || progress.checkpointLessons >= interval;
  const snoozedUntil = progress.checkpointSnoozedUntil && progress.checkpointSnoozedUntil > today
    ? progress.checkpointSnoozedUntil
    : null;
  const due = thresholdReached && !snoozedUntil;
  const ready = due && savedCount >= CHECKPOINT_BASELINE_COUNT;
  const waitingForWords = due && savedCount < CHECKPOINT_BASELINE_COUNT;
  const lessonsUntilDue = thresholdReached ? 0 : Math.max(0, interval - progress.checkpointLessons);
  return {
    interval,
    savedCount,
    due,
    ready,
    waitingForWords,
    snoozedUntil,
    lessonsUntilDue,
    thresholdReached,
  };
}

export function recordCheckpointLesson(progress: Progress) {
  progress.checkpointLessons = Math.max(0, progress.checkpointLessons || 0) + 1;
  if (progress.checkpointLessons >= normalizeCheckpointEvery(progress.settings.checkpointEvery)) {
    progress.checkpointDue = true;
  }
}

export function refreshCheckpointDue(progress: Progress) {
  const interval = normalizeCheckpointEvery(progress.settings.checkpointEvery);
  if (progress.checkpointLessons >= interval) progress.checkpointDue = true;
}

export function applyCheckpointSkip(progress: Progress, days: number, today = todayISO()) {
  progress.checkpointDue = true;
  progress.checkpointSnoozedUntil = addDays(today, days);
}

function toPhrase(card: DeckCard): Phrase {
  return {
    target: card.target,
    english: card.english,
    romanization: card.romanization,
    emoji: card.emoji,
    mnemonic: card.mnemonic,
  };
}

function hardRecallDrill(card: DeckCard, language: LanguageCode, phase: CheckpointPhase): CheckpointDrill {
  return {
    kind: 'typeStrict',
    emoji: '',
    romanization: '',
    prompt: `Write the ${languageDefinition(language).name} for "${card.english}".`,
    hint: '',
    choices: [],
    answer: card.target,
    alternatives: [],
    explanation: `${card.target} = ${card.english}`,
    wordTarget: card.target,
    phase,
  };
}

function batchKeyOf(card: DeckCard): string {
  return card.sessionId ? `session:${card.sessionId}` : `date:${card.addedOn || 'unknown'}`;
}

function batchLabels(progress: Progress, cards: DeckCard[]): Map<string, string> {
  const sessions = new Map((progress.sessions ?? []).filter((session) => session.id).map((session) => [session.id as string, session]));
  const labels = new Map<string, string>();
  for (const card of cards) {
    const key = batchKeyOf(card);
    if (labels.has(key)) continue;
    if (card.sessionId) {
      const session = sessions.get(card.sessionId);
      labels.set(key, session ? `${session.patternTitle} · ${session.date}` : `Saved ${card.addedOn || 'recently'}`);
    } else {
      labels.set(key, `Saved ${card.addedOn || 'recently'}`);
    }
  }
  return labels;
}

export function buildCheckpoint(progress: Progress, language: LanguageCode): { words: Phrase[]; drills: CheckpointDrill[] } {
  const cards = uniqueDeckCards(progress.deck);
  if (cards.length < CHECKPOINT_BASELINE_COUNT) return { words: [], drills: [] };

  const recent = new Set(progress.checkpointRecent ?? []);
  const retests = new Set(progress.checkpointRetests ?? []);
  const selected: DeckCard[] = [];
  const selectedTargets = new Set<string>();
  const add = (card: DeckCard) => {
    if (selected.length >= CHECKPOINT_BASELINE_COUNT || selectedTargets.has(card.target)) return;
    selectedTargets.add(card.target);
    selected.push(card);
  };

  const retestCards = shuffle(cards.filter((card) => retests.has(card.target)));
  for (const card of retestCards.slice(0, CHECKPOINT_MAX_RETESTS_IN_BASELINE)) add(card);

  const fresh = shuffle(cards.filter((card) => !selectedTargets.has(card.target) && !recent.has(card.target)));
  for (const card of fresh) add(card);

  if (selected.length < CHECKPOINT_BASELINE_COUNT) {
    const rest = shuffle(cards.filter((card) => !selectedTargets.has(card.target)));
    for (const card of rest) add(card);
  }

  const baseline = shuffle(selected.slice(0, CHECKPOINT_BASELINE_COUNT));
  return {
    words: baseline.map(toPhrase),
    drills: baseline.map((card) => hardRecallDrill(card, language, 'baseline')),
  };
}

export function normalizeCheckpointAnswers(raw: unknown): CheckpointAnswer[] {
  return (Array.isArray(raw) ? raw : [])
    .map((item: any): CheckpointAnswer => ({
      target: typeof item?.target === 'string' ? item.target.trim() : '',
      ok: item?.ok === true,
      phase: item?.phase === 'follow-up' ? 'follow-up' : 'baseline',
    }))
    .filter((answer) => answer.target)
    .slice(0, CHECKPOINT_BASELINE_COUNT + CHECKPOINT_MAX_FOLLOW_UPS);
}

export function buildFollowUp(
  progress: Progress,
  language: LanguageCode,
  answers: CheckpointAnswer[],
): { drill: CheckpointDrill; word: Phrase } | null {
  const followUpCount = answers.filter((answer) => answer.phase === 'follow-up').length;
  if (followUpCount >= CHECKPOINT_MAX_FOLLOW_UPS) return null;

  const cards = uniqueDeckCards(progress.deck);
  const byTarget = new Map(cards.map((card) => [card.target, card]));
  const asked = new Set(answers.filter((answer) => byTarget.has(answer.target)).map((answer) => answer.target));
  const batchCards = new Map<string, DeckCard[]>();
  for (const card of cards) {
    const key = batchKeyOf(card);
    const list = batchCards.get(key) ?? [];
    list.push(card);
    batchCards.set(key, list);
  }

  type BatchMisses = { cards: DeckCard[]; misses: number; probeMisses: number; probeCorrect: number };
  const missesByBatch = new Map<string, BatchMisses>();
  for (const answer of answers) {
    if (answer.ok) continue;
    const card = byTarget.get(answer.target);
    if (!card) continue;
    const key = batchKeyOf(card);
    const entry = missesByBatch.get(key) ?? { cards: batchCards.get(key) ?? [], misses: 0, probeMisses: 0, probeCorrect: 0 };
    entry.misses += 1;
    if (answer.phase === 'follow-up') entry.probeMisses += 1;
    missesByBatch.set(key, entry);
  }
  // A correct probe cancels a baseline miss when deciding whether to probe that batch again.
  for (const answer of answers) {
    if (answer.phase !== 'follow-up' || !answer.ok) continue;
    const card = byTarget.get(answer.target);
    if (!card) continue;
    const entry = missesByBatch.get(batchKeyOf(card));
    if (entry) entry.probeCorrect += 1;
  }

  let candidates = [...missesByBatch.entries()]
    .map(([key, entry]) => ({ key, entry, evidence: entry.misses - entry.probeCorrect }))
    .filter(({ entry, evidence }) => evidence > 0 && entry.cards.some((card) => !asked.has(card.target)));
  if (!candidates.length) return null;
  candidates = shuffle(candidates).sort(
    (a, b) => b.evidence - a.evidence || b.entry.probeMisses - a.entry.probeMisses || b.entry.misses - a.entry.misses,
  );

  const chosen = candidates[0];
  const untested = chosen.entry.cards.filter((card) => !asked.has(card.target));
  const recent = new Set(progress.checkpointRecent ?? []);
  const fresh = untested.filter((card) => !recent.has(card.target));
  const pool = fresh.length ? fresh : untested;
  const card = shuffle(pool)[0];
  if (!card) return null;
  return { drill: hardRecallDrill(card, language, 'follow-up'), word: toPhrase(card) };
}

export function summarizeWeakBatches(progress: Progress, answers: CheckpointAnswer[]): CheckpointWeakBatch[] {
  const cards = uniqueDeckCards(progress.deck);
  const byTarget = new Map(cards.map((card) => [card.target, card]));
  const labels = batchLabels(progress, cards);
  const batches = new Map<string, { cards: DeckCard[]; attempted: number; missed: string[] }>();
  for (const card of cards) {
    const key = batchKeyOf(card);
    const entry = batches.get(key) ?? { cards: [], attempted: 0, missed: [] };
    entry.cards.push(card);
    batches.set(key, entry);
  }
  for (const answer of answers) {
    const card = byTarget.get(answer.target);
    if (!card) continue;
    const entry = batches.get(batchKeyOf(card));
    if (!entry) continue;
    entry.attempted += 1;
    if (!answer.ok) entry.missed.push(answer.target);
  }
  return [...batches.entries()]
    .filter(([, entry]) => entry.missed.length >= 2)
    .map(([key, entry]) => ({
      id: key,
      label: labels.get(key) ?? 'Lesson batch',
      attempted: entry.attempted,
      missed: entry.missed,
      total: entry.cards.length,
    }))
    .sort((a, b) => b.missed.length - a.missed.length || b.attempted - a.attempted);
}

export function applyCheckpointCompletion(progress: Progress, answers: CheckpointAnswer[]): CheckpointWeakBatch[] {
  const cards = uniqueDeckCards(progress.deck);
  const byTarget = new Map(cards.map((card) => [card.target, card]));
  const valid = answers.filter((answer) => byTarget.has(answer.target));
  const recent = new Set(progress.checkpointRecent ?? []);
  const retests = new Set(progress.checkpointRetests ?? []);
  for (const answer of valid) {
    recent.delete(answer.target);
    recent.add(answer.target);
    if (answer.ok) retests.delete(answer.target);
    else retests.add(answer.target);
  }
  progress.checkpointRecent = [...recent].slice(-40);
  progress.checkpointRetests = [...retests].slice(-60);
  const weakBatches = summarizeWeakBatches(progress, valid);
  progress.checkpointLessons = 0;
  progress.checkpointDue = false;
  progress.checkpointSnoozedUntil = null;
  return weakBatches;
}
