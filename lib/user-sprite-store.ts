import { promises as fs } from 'fs';
import path from 'path';
import { normalizeLearnerAppearance, type LearnerSpriteAppearance } from './user-sprite';

const DATA_DIR = path.join(process.cwd(), 'data');
const USER_SPRITE_FILE = path.join(DATA_DIR, 'user-sprite.json');

async function readJson(): Promise<unknown | null> {
  try {
    return JSON.parse(await fs.readFile(USER_SPRITE_FILE, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' || error instanceof SyntaxError) return null;
    throw error;
  }
}

export async function readUserSprite(): Promise<LearnerSpriteAppearance> {
  return normalizeLearnerAppearance(await readJson());
}

let writeQueue: Promise<unknown> = Promise.resolve();

export function updateUserSprite(change: (current: LearnerSpriteAppearance) => unknown): Promise<LearnerSpriteAppearance> {
  const run = writeQueue.then(async () => {
    const current = await readUserSprite();
    const normalized = normalizeLearnerAppearance(change(current));
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(USER_SPRITE_FILE, `${JSON.stringify(normalized, null, 2)}\n`);
    return normalized;
  });
  writeQueue = run.catch(() => undefined);
  return run;
}
