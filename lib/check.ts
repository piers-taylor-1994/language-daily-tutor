import { api } from './api';
import type { LanguageCode } from './languages';
import { isCorrect } from './normalize';
import type { Drill, DrillKind } from './types';

// Free-typed answers get an AI judgement so natural alternatives are accepted.
// The local normalized check is the fallback when the AI service is unavailable.
const AI_CHECKED: DrillKind[] = ['typeHint', 'typeStrict', 'script'];

export async function checkDrillAnswer(
  drill: Drill,
  guess: string,
  language: LanguageCode,
): Promise<{ ok: boolean; note: string }> {
  let ok = isCorrect(guess, drill.answer, drill.alternatives, language);
  let note = '';
  if (AI_CHECKED.includes(drill.kind)) {
    try {
      const result = await api<{ ok: boolean; note?: string }>('/api/check-answer', {
        method: 'POST',
        body: JSON.stringify({ guess, answer: drill.answer, prompt: drill.prompt }),
      });
      ok = result.ok;
      note = result.note || '';
    } catch {
      // Keep the local check available if the optional AI judgement is unavailable.
    }
  }
  return { ok, note };
}
