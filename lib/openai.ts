import OpenAI from 'openai';
import { NextResponse } from 'next/server';

export const MODEL = 'gpt-5.4';
// Same model as MODEL for now. Set it to a different model to split roleplay from the other routes.
export const ROLEPLAY_MODEL = 'gpt-5.4';

export class ConfigError extends Error {}

// Sends one prompt and parses the JSON reply. The key is only read on the server.
export async function askJson<T>(input: string, model: string = MODEL): Promise<T> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new ConfigError('OPENAI_API_KEY is not set. Add it to .env.local and restart the dev server.');

  const client = new OpenAI({ apiKey });
  const response = await client.responses.create({
    model,
    input,
    text: { format: { type: 'json_object' } },
  });
  const cleaned = response.output_text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
  return JSON.parse(cleaned) as T;
}

export function errorResponse(error: unknown, label: string) {
  if (error instanceof ConfigError) return NextResponse.json({ error: error.message }, { status: 500 });
  console.error(`${label} failed:`, error);
  return NextResponse.json({ error: `${label} failed. Check the server log.` }, { status: 502 });
}
