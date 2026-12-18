import OpenAI from 'openai';
import { NextResponse } from 'next/server';
import { isLanguageCode, languageDefinition, languageName } from '@/lib/languages';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 1000) : '';
  const language = body?.language;
  if (!isLanguageCode(language)) return NextResponse.json({ error: 'A supported language code is required.' }, { status: 400 });
  if (!text) return NextResponse.json({ error: 'Text is required.' }, { status: 400 });

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'OPENAI_API_KEY is not set.' }, { status: 500 });

  try {
    const client = new OpenAI({ apiKey });
    const speech = await client.audio.speech.create({
      model: 'gpt-4o-mini-tts',
      voice: 'coral',
      input: text,
      instructions: languageDefinition(language).speechGuidance,
      response_format: 'mp3',
      speed: 0.8,
    });
    return new Response(await speech.arrayBuffer(), {
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Speech generation failed:', error);
    return NextResponse.json({ error: `${languageName(language)} audio generation failed.` }, { status: 502 });
  }
}
