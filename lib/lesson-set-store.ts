import { createHash } from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';
import type { LanguageCode } from './languages';
import type { Lesson, PathwayLessonPreview, Stage } from './types';

type StoredLessonSet = {
  signature: string;
  lessons: Record<string, Lesson>;
  examples?: PathwayLessonPreview[];
  guidance?: string;
  updatedAt: string;
};

type LessonSetFile = { version: 1; stages: Record<string, StoredLessonSet> };

const DATA_DIR = path.join(process.cwd(), 'data', 'languages');
let writeQueue: Promise<unknown> = Promise.resolve();

function storePath(language: LanguageCode) {
  return path.join(DATA_DIR, language, 'lesson-sets.json');
}

export function stageLessonSignature(stage: Stage): string {
  const source = JSON.stringify({
    id: stage.id,
    title: stage.title,
    summary: stage.summary,
    blocks: stage.blocks,
    units: stage.units ?? [],
  });
  return createHash('sha256').update(source).digest('hex');
}

async function readStore(language: LanguageCode): Promise<LessonSetFile> {
  try {
    const raw = JSON.parse(await fs.readFile(storePath(language), 'utf8')) as Partial<LessonSetFile>;
    if (!raw || raw.version !== 1 || !raw.stages || typeof raw.stages !== 'object') return { version: 1, stages: {} };
    return { version: 1, stages: raw.stages };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' || error instanceof SyntaxError) return { version: 1, stages: {} };
    throw error;
  }
}

async function updateStore(language: LanguageCode, change: (store: LessonSetFile) => void) {
  const task = writeQueue.then(async () => {
    const store = await readStore(language);
    change(store);
    const file = storePath(language);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, `${JSON.stringify(store, null, 2)}\n`);
  });
  writeQueue = task.catch(() => undefined);
  await task;
}

export async function readStageLesson(language: LanguageCode, stage: Stage, target: string): Promise<Lesson | null> {
  const store = await readStore(language);
  const set = store.stages[stage.id];
  if (!set || set.signature !== stageLessonSignature(stage)) return null;
  return set.lessons[target] ?? null;
}

export async function readStageLessonSet(language: LanguageCode, stage: Stage) {
  const store = await readStore(language);
  const set = store.stages[stage.id];
  if (!set || set.signature !== stageLessonSignature(stage)) return null;
  return set;
}

export async function saveStageLesson(
  language: LanguageCode,
  stage: Stage,
  target: string,
  lesson: Lesson,
  context: { examples?: PathwayLessonPreview[]; guidance?: string } = {},
) {
  const signature = stageLessonSignature(stage);
  await updateStore(language, (store) => {
    const existing = store.stages[stage.id];
    const set: StoredLessonSet = existing?.signature === signature
      ? { ...existing, lessons: { ...existing.lessons }, updatedAt: new Date().toISOString() }
      : { signature, lessons: {}, updatedAt: new Date().toISOString() };
    set.lessons[target] = lesson;
    if (context.examples?.length) set.examples = context.examples;
    if (context.guidance) set.guidance = context.guidance;
    store.stages[stage.id] = set;
  });
}
