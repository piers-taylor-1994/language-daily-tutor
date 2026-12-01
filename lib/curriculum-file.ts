import { promises as fs } from 'fs';
import path from 'path';
import type { Stage } from './types';

// The course file. The seed ships in the repo; the app appends a stage each time a route is chosen.
// Server-only: imported by route handlers, never by components.
const FILE = path.join(process.cwd(), 'content', 'curriculum.json');

export async function readStages(): Promise<Stage[]> {
  const raw = JSON.parse(await fs.readFile(FILE, 'utf8'));
  return Array.isArray(raw.stages) ? raw.stages : [];
}

export async function writeStages(stages: Stage[]) {
  await fs.writeFile(FILE, `${JSON.stringify({ stages }, null, 2)}\n`);
}
