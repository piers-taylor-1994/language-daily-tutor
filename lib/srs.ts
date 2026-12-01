import type { DeckCard } from './types';

// Days until the next review for each box (box 1 → 1 day, box 6 → 30 days).
export const BOX_INTERVALS = [1, 2, 4, 7, 14, 30];

export function todayISO(): string {
  return new Date().toLocaleDateString('en-CA');
}

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00`);
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString('en-CA');
}

// Cards due today, most overdue first. Capped so one session stays short.
export function dueCards(deck: DeckCard[], today = todayISO(), limit = 6): DeckCard[] {
  return deck
    .filter((card) => card.due <= today)
    .sort((a, b) => a.due.localeCompare(b.due) || a.box - b.box)
    .slice(0, limit);
}

export function applyReview(card: DeckCard, remembered: boolean, today = todayISO()): DeckCard {
  const reps = card.reps + 1;
  if (remembered) {
    const box = Math.min(card.box + 1, BOX_INTERVALS.length);
    return { ...card, box, reps, due: addDays(today, BOX_INTERVALS[box - 1]) };
  }
  return { ...card, box: 0, reps, lapses: card.lapses + 1, due: addDays(today, 1) };
}
