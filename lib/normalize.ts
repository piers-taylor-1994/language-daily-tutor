// Korean spacing is loose in practice, so compare with all whitespace and most punctuation removed.
export function normalizeKorean(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[.,!?~'"“”‘’。、]/g, '')
    .replace(/\s+/g, '');
}

export function isCorrect(guess: string, answer: string, alternatives: string[]): boolean {
  const normalized = normalizeKorean(guess);
  if (!normalized) return false;
  return [answer, ...alternatives].some((option) => normalizeKorean(option) === normalized);
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
