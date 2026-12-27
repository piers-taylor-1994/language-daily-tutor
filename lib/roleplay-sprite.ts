import type { LanguageDefinition } from './languages';
import type { RoleplayMood } from './types';

export const ROLEPLAY_MOODS = ['happy', 'sad', 'angry', 'confused', 'neutral'] as const satisfies readonly RoleplayMood[];

export type RoleplayExpression = {
  id: RoleplayMood;
  title: string;
  description: string;
  eyes: readonly [string, string];
  mouth: readonly [string, string, string];
  marker?: string;
};

export const ROLEPLAY_EXPRESSIONS: Record<RoleplayMood, RoleplayExpression> = {
  happy: {
    id: 'happy',
    title: 'Happy',
    description: 'Bright eyes and a friendly smile',
    eyes: ['^', '^'],
    mouth: ['u', 'o', 'u'],
  },
  sad: {
    id: 'sad',
    title: 'Sad',
    description: 'Downcast eyes and a small frown',
    eyes: ['v', 'v'],
    mouth: ['n', 'o', 'n'],
  },
  angry: {
    id: 'angry',
    title: 'Angry',
    description: 'Furrowed brows and a tight frown',
    eyes: ['>', '<'],
    mouth: ['^', 'o', '^'],
  },
  confused: {
    id: 'confused',
    title: 'Confused',
    description: 'A puzzled look with a question beside it',
    marker: '?',
    eyes: ['o', 'o'],
    mouth: ['~', 'o', '~'],
  },
  neutral: {
    id: 'neutral',
    title: 'Neutral',
    description: 'Even eyes and a calm, level expression',
    eyes: ['.', '.'],
    mouth: ['-', 'o', '-'],
  },
};

export function isRoleplayMood(value: unknown): value is RoleplayMood {
  return typeof value === 'string' && (ROLEPLAY_MOODS as readonly string[]).includes(value);
}

export function normalizeRoleplayMood(value: unknown): RoleplayMood {
  return isRoleplayMood(value) ? value : 'neutral';
}

const FACE_WIDTH = 11;
const INNER_WIDTH = FACE_WIDTH - 2;

function displayWidth(text: string): number {
  return Array.from(text).length;
}

function centerLine(line: string, width: number): string {
  const length = displayWidth(line);
  if (length >= width) return line;
  const left = Math.floor((width - length) / 2);
  const right = width - length - left;
  return `${' '.repeat(left)}${line}${' '.repeat(right)}`;
}

export function buildRoleplaySpriteArt(
  definition: Pick<LanguageDefinition, 'spriteHatArt'>,
  mood: RoleplayMood = 'neutral',
  mouthFrame?: number,
): string {
  const expression = ROLEPLAY_EXPRESSIONS[normalizeRoleplayMood(mood)];
  const mouth = mouthFrame == null
    ? expression.mouth[0]
    : expression.mouth[Math.abs(Math.trunc(mouthFrame)) % expression.mouth.length];
  const marker = expression.marker ?? ' ';
  const hatLines = (definition.spriteHatArt ?? '  ____\n /____\\').split('\n').map((line) => line.trimEnd());
  const hatWidth = Math.max(0, ...hatLines.map(displayWidth));
  const width = Math.max(FACE_WIDTH, hatWidth);
  const hatOffset = Math.floor((width - hatWidth) / 2);
  const hatRows = hatLines.map((line) => {
    const padded = `${' '.repeat(hatOffset)}${line}`;
    return `${padded}${' '.repeat(Math.max(0, width - displayWidth(padded)))}`;
  });
  const eyeRow = `|${centerLine(`${expression.eyes[0]}   ${expression.eyes[1]}`, INNER_WIDTH)}|`;
  const mouthRow = `|${centerLine(mouth, INNER_WIDTH)}|`;
  const faceRows = [
    centerLine('.---.', width),
    centerLine(`/${' '.repeat(FACE_WIDTH - 4)}\\`, width),
    centerLine(eyeRow, width),
    centerLine(mouthRow, width),
    centerLine(`\\${'_'.repeat(FACE_WIDTH - 4)}/`, width),
  ];
  const markerRowIndex = hatRows.length + 2;
  return [...hatRows, ...faceRows]
    .map((row, index) => `${row} ${index === markerRowIndex && expression.marker ? marker : ' '}`)
    .join('\n');
}
