import OpenAI from 'openai';
import { NextResponse } from 'next/server';

export const MODEL = 'gpt-5.4';
// Roleplay can be split independently from the generic model if needed later.
export const ROLEPLAY_MODEL = 'gpt-5.4';
// Used only when authoring a complete 16-lesson course after placement or pathway selection.
export const COURSE_MODEL = 'gpt-6.2-sol';

export type ReasoningEffort = 'medium' | 'high';

export class ConfigError extends Error {}

// The model sometimes appends text after the JSON object. Keep only the first
// complete JSON value instead of failing on the trailing characters.
function extractJson(text: string): string {
  const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
  try {
    JSON.parse(cleaned);
    return cleaned;
  } catch {
    // Fall through and scan for a balanced JSON object or array.
  }

  const start = cleaned.search(/[{[]/);
  if (start === -1) return cleaned;
  const open = cleaned[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === open) {
      depth++;
    } else if (ch === close) {
      depth--;
      if (depth === 0) return cleaned.slice(start, i + 1);
    }
  }
  return cleaned;
}

// Sends one prompt and parses the JSON reply. The key is only read on the server.
export async function askJson<T>(input: string, model: string = MODEL, options: { reasoningEffort?: ReasoningEffort } = {}): Promise<T> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new ConfigError('OPENAI_API_KEY is not set. Add it to .env.local and restart the dev server.');

  const client = new OpenAI({ apiKey });
  const response = await client.responses.create({
    model,
    input,
    text: { format: { type: 'json_object' } },
    ...(options.reasoningEffort ? { reasoning: { effort: options.reasoningEffort } } : {}),
  });
  return JSON.parse(extractJson(response.output_text)) as T;
}

export function errorResponse(error: unknown, label: string) {
  if (error instanceof ConfigError) return NextResponse.json({ error: error.message }, { status: 500 });
  console.error(`${label} failed:`, error);
  return NextResponse.json({ error: `${label} failed. Check the server log.` }, { status: 502 });
}
