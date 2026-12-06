import { promises as fs } from 'fs';
import path from 'path';
import type { Stage } from './types';
import type { TargetLanguage } from './types';
import { hasTargetScript } from './languages';

// The course file. The seed ships in the repo; the app appends a stage each time a route is chosen.
// Server-only: imported by route handlers, never by components.
const FILE = path.join(process.cwd(), 'content', 'curriculum.json');

// A small offline-friendly first course for learners who choose Mandarin. The
// Korean starter course lives in content/curriculum.json; this equivalent seed
// must not depend on a user-created data directory or an AI-generated path.
const MANDARIN_STARTER: Stage[] = [{
  id: 'starter-zh',
  title: 'Mandarin starter',
  summary: 'Start with greetings and useful everyday words, then build your own learning path.',
  units: [{ title: 'Your first words', goal: 'Greet people and introduce yourself in Mandarin.', blocks: ['你好', '我', '是', '谢谢', '再见'] }],
  blocks: [
    { korean: '你好', english: 'hello', romanization: 'nǐ hǎo', kind: 'word', emoji: '👋' },
    { korean: '我', english: 'I; me', romanization: 'wǒ', kind: 'pronoun', emoji: '🙋' },
    { korean: '是', english: 'to be; am; is; are', romanization: 'shì', kind: 'verb', emoji: '🟰' },
    { korean: '谢谢', english: 'thank you', romanization: 'xièxie', kind: 'word', emoji: '🙏' },
    { korean: '再见', english: 'goodbye', romanization: 'zàijiàn', kind: 'word', emoji: '👋' },
    { korean: '你', english: 'you', romanization: 'nǐ', kind: 'pronoun', emoji: '👉' },
    { korean: '好', english: 'good; well', romanization: 'hǎo', kind: 'word', emoji: '👍' },
    { korean: '不', english: 'not; no', romanization: 'bù', kind: 'form', emoji: '🚫' },
    { korean: '吗', english: 'yes/no question particle', romanization: 'ma', kind: 'particle', emoji: '❓' },
    { korean: '喜欢', english: 'to like', romanization: 'xǐhuan', kind: 'verb', emoji: '😍' },
    { korean: '吃', english: 'to eat', romanization: 'chī', kind: 'verb', emoji: '🍽️' },
    { korean: '喝', english: 'to drink', romanization: 'hē', kind: 'verb', emoji: '🥤' },
    { korean: '水', english: 'water', romanization: 'shuǐ', kind: 'noun', emoji: '💧' },
    { korean: '茶', english: 'tea', romanization: 'chá', kind: 'noun', emoji: '🍵' },
    { korean: '请', english: 'please', romanization: 'qǐng', kind: 'word', emoji: '✨' },
    { korean: '想', english: 'to want; would like', romanization: 'xiǎng', kind: 'verb', emoji: '💭' },
  ],
}];

function curriculumPath(language: TargetLanguage) {
  return language === 'zh' ? path.join(process.cwd(), 'data', 'curriculum-zh.json') : FILE;
}

export async function readStages(language: TargetLanguage = 'ko'): Promise<Stage[]> {
  let raw: any;
  try {
    raw = JSON.parse(await fs.readFile(curriculumPath(language), 'utf8'));
  } catch (error) {
    if (language === 'zh' && (error as NodeJS.ErrnoException).code === 'ENOENT') return MANDARIN_STARTER;
    throw error;
  }
  if (!Array.isArray(raw.stages) || raw.stages.length === 0) return language === 'zh' ? MANDARIN_STARTER : [];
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
