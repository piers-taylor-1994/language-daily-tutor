import { promises as fs } from 'fs';
import path from 'path';
import { DEFAULT_LANGUAGE, isLanguageCode, resolveLanguage, type LanguageCode } from './languages';

// The first-run language choice lives outside progress so future language-aware
// features can read it without depending on the shape of progress.json.
const FILE = path.join(process.cwd(), 'data', 'language.json');

export type LanguageRecord = { language: LanguageCode };

export async function readLanguageRecord(): Promise<LanguageRecord | null> {
  try {
    const raw = JSON.parse(await fs.readFile(FILE, 'utf8'));
    return isLanguageCode(raw?.language) ? { language: raw.language } : null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' || error instanceof SyntaxError) return null;
    throw error;
  }
}

export async function readSelectedLanguage(fallback: LanguageCode = DEFAULT_LANGUAGE): Promise<LanguageCode> {
  return (await readLanguageRecord())?.language ?? resolveLanguage(fallback);
}

export async function writeSelectedLanguage(language: unknown): Promise<LanguageCode> {
  if (!isLanguageCode(language)) throw new Error(`Unknown language code: ${String(language)}`);
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, `${JSON.stringify({ language }, null, 2)}\n`);
  return language;
}
