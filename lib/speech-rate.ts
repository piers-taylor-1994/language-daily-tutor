export const DEFAULT_SPEECH_RATE = 0.9;
export const MIN_SPEECH_RATE = 0.5;
export const MAX_SPEECH_RATE = 1.5;
export const SPEECH_RATE_STEP = 0.05;

export function normalizeSpeechRate(value: unknown): number {
  const numeric = typeof value === 'number'
    ? value
    : typeof value === 'string' && value.trim()
      ? Number(value)
      : Number.NaN;
  if (!Number.isFinite(numeric)) return DEFAULT_SPEECH_RATE;
  const clamped = Math.min(MAX_SPEECH_RATE, Math.max(MIN_SPEECH_RATE, numeric));
  const stepped = Math.round(clamped / SPEECH_RATE_STEP) * SPEECH_RATE_STEP;
  return Number(Math.min(MAX_SPEECH_RATE, Math.max(MIN_SPEECH_RATE, stepped)).toFixed(2));
}

export function formatSpeechRate(rate: number): string {
  return `${Number(normalizeSpeechRate(rate).toFixed(2))}×`;
}
