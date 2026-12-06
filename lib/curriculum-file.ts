import { promises as fs } from 'fs';
import path from 'path';
import type { Block, LearningUnit, Stage } from './types';
import { DEFAULT_LANGUAGE, resolveLanguage, type LanguageCode } from './languages';
import { str, targetText } from './validate';

// Curriculum is stored per language. The seed files in content/ are read-only
// starting points; the app writes updates to data/languages/<code>/curriculum.json.
const PROJECT_ROOT = process.cwd();
const DATA_DIR = path.join(PROJECT_ROOT, 'data');
const LANGUAGES_DIR = path.join(DATA_DIR, 'languages');
const STARTERS_DIR = path.join(PROJECT_ROOT, 'content', 'starters');
const KOREAN_SEED = path.join(PROJECT_ROOT, 'content', 'curriculum.json');

export function curriculumFile(language: LanguageCode) {
  return path.join(LANGUAGES_DIR, language, 'curriculum.json');
}

function normalizeBlock(raw: any): Block | null {
  const target = targetText(raw);
  const english = str(raw?.english);
  if (!target || !english) return null;
  const kinds = ['pronoun', 'noun', 'word', 'stem', 'verb', 'particle', 'form'];
  return {
    target,
    english,
    romanization: str(raw?.romanization) || undefined,
    kind: kinds.includes(raw?.kind) ? raw.kind : 'word',
    emoji: str(raw?.emoji) || undefined,
    mnemonic: str(raw?.mnemonic) || undefined,
  };
}

function normalizeUnit(raw: any, available: Set<string>): LearningUnit | null {
  const title = str(raw?.title);
  const goal = str(raw?.goal);
  const blocks = (Array.isArray(raw?.blocks) ? raw.blocks : []).map(str).filter((block: string) => available.has(block));
  if (!title || !goal || !blocks.length) return null;
  return { title, goal, blocks };
}

function normalizeStage(raw: any, index: number): Stage | null {
  const blocks = (Array.isArray(raw?.blocks) ? raw.blocks : []).map(normalizeBlock).filter((block: Block | null): block is Block => block !== null);
  if (!blocks.length) return null;
  const available = new Set<string>(blocks.map((block: Block) => block.target));
  const units = (Array.isArray(raw?.units) ? raw.units : [])
    .map((unit: any) => normalizeUnit(unit, available))
    .filter((unit: LearningUnit | null): unit is LearningUnit => unit !== null);
  return {
    id: str(raw?.id) || `stage-${index + 1}`,
    title: str(raw?.title) || `Stage ${index + 1}`,
    summary: str(raw?.summary),
    blocks,
    units: units.length ? units : undefined,
    abandoned: raw?.abandoned === true ? true : undefined,
  };
}

function normalizeStages(raw: any): Stage[] {
  const stages = Array.isArray(raw?.stages) ? raw.stages : Array.isArray(raw) ? raw : [];
  return stages.map(normalizeStage).filter((stage: Stage | null): stage is Stage => stage !== null);
}

async function readJson(file: string): Promise<any | null> {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' || error instanceof SyntaxError) return null;
    throw error;
  }
}

async function legacyCurriculumFiles(language: LanguageCode): Promise<string[]> {
  // Only data/ counts as legacy. Folders such as data_kr/ or data_ch/ are ignored.
  return [path.join(DATA_DIR, `curriculum-${language}.json`)];
}

async function seedStages(language: LanguageCode): Promise<{ raw: any; legacyFile?: string } | null> {
  for (const file of await legacyCurriculumFiles(language)) {
    const raw = await readJson(file);
    if (raw) return { raw, legacyFile: file };
  }
  const starter = await readJson(path.join(STARTERS_DIR, `${language}.json`));
  if (starter) return { raw: starter };
  if (language === DEFAULT_LANGUAGE) {
    const seed = await readJson(KOREAN_SEED);
    if (seed) return { raw: seed };
  }
  return null;
}

async function backupLegacyCurriculum(file: string, language: LanguageCode) {
  if (path.basename(path.dirname(file)) !== 'data') return;
  const backup = path.join(DATA_DIR, `curriculum-${language}.backup-before-language-split.json`);
  try {
    await fs.access(backup);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.copyFile(file, backup);
  }
}

export async function readStages(language: unknown = DEFAULT_LANGUAGE): Promise<Stage[]> {
  const code = resolveLanguage(language);
  const current = normalizeStages(await readJson(curriculumFile(code)));
  if (current.length) return current;

  const seed = await seedStages(code);
  if (!seed) return [];
  if (seed.legacyFile) await backupLegacyCurriculum(seed.legacyFile, code);
  const stages = normalizeStages(seed.raw);
  if (stages.length) await writeStages(stages, code);
  return stages;
}

export async function writeStages(stages: Stage[], language: unknown = DEFAULT_LANGUAGE) {
  const code = resolveLanguage(language);
  const file = curriculumFile(code);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, `${JSON.stringify({ stages: normalizeStages(stages) }, null, 2)}\n`);
}
