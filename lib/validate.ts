// Small helpers for cleaning up model output before it reaches the UI.
export const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

export const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

// Older saved data and model replies used language-specific field names.
// Everything now uses the neutral "target" field, but reads stay backward compatible.
export function targetText(item: any): string {
  return str(item?.target) || str(item?.korean) || str(item?.chinese);
}

// Reads a phrase with its optional visual-memory fields.
export function phrase(value: unknown): { target: string; english: string; romanization: string; emoji: string; mnemonic: string } {
  const item = (value ?? {}) as Record<string, unknown>;
  return {
    target: targetText(item),
    english: str(item.english),
    romanization: str(item.romanization),
    emoji: str(item.emoji),
    mnemonic: str(item.mnemonic),
  };
}
