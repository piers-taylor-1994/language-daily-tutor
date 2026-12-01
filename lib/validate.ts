// Small helpers for cleaning up model output before it reaches the UI.
export const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

export const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

// Reads a phrase with its optional visual-memory fields.
export function phrase(value: unknown): { korean: string; english: string; romanization: string; emoji: string; mnemonic: string } {
  const item = (value ?? {}) as Record<string, unknown>;
  return {
    korean: str(item.korean),
    english: str(item.english),
    romanization: str(item.romanization),
    emoji: str(item.emoji),
    mnemonic: str(item.mnemonic),
  };
}
