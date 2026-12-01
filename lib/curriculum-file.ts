import { promises as fs } from 'fs';
import path from 'path';
import type { Stage } from './types';
import type { TargetLanguage } from './types';
import { hasTargetScript } from './languages';

// The course file. The seed ships in the repo; the app appends a stage each time a route is chosen.
// Server-only: imported by route handlers, never by components.
const FILE = path.join(process.cwd(), 'content', 'curriculum.json');

function curriculumPath(language: TargetLanguage) {
  return language === 'zh' ? path.join(process.cwd(), 'data', 'curriculum-zh.json') : FILE;
}

export async function readStages(language: TargetLanguage = 'ko'): Promise<Stage[]> {
  let raw: any;
  try {
    raw = JSON.parse(await fs.readFile(curriculumPath(language), 'utf8'));
  } catch (error) {
    if (language === 'zh' && (error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
  if (!Array.isArray(raw.stages)) return [];
  if (language === 'ko') return raw.stages;
  return raw.stages.map((stage: Stage) => {
    const blocks = (Array.isArray(stage.blocks) ? stage.blocks : []).filter((block) => hasTargetScript(block.korean, language));
    const available = new Set(blocks.map((block) => block.korean));
    return {
      ...stage,
      blocks,
      units: stage.units?.map((unit) => ({ ...unit, blocks: unit.blocks.filter((block) => available.has(block)) })).filter((unit) => unit.blocks.length),
    };
  }).filter((stage: Stage) => stage.blocks.length > 0);
}

export async function writeStages(stages: Stage[], language: TargetLanguage = 'ko') {
  const file = curriculumPath(language);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, `${JSON.stringify({ stages }, null, 2)}\n`);
}
