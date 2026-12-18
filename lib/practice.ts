import { languageDefinition, type LanguageCode } from './languages';
import { shuffle } from './normalize';
import type { Drill, DrillKind, Phrase, PracticeSetDrill } from './types';

// Practice is generated from the learner's own words. Related items make
// strong, meaningful distractors; a single item draws from other known items.
export const MIN_PRACTICE_WORDS = 1;
export const MAX_PRACTICE_WORDS = 6;

function uniqueWords(words: Phrase[]): Phrase[] {
  const seen = new Set<string>();
  return words.filter((word) => {
    if (!word.target || !word.english || seen.has(word.target)) return false;
    seen.add(word.target);
    return true;
  });
}

function mcChoices(word: Phrase, words: Phrase[]): string[] {
  // Avoid distractors with the same English meaning, which would make the
  // question ambiguous, then fill any remaining slots from the set.
  const differentMeaning = words
    .filter((candidate) => candidate.target !== word.target && candidate.english !== word.english)
    .map((candidate) => candidate.target);
  const sameMeaning = words
    .filter((candidate) => candidate.target !== word.target && candidate.english === word.english)
    .map((candidate) => candidate.target);
  return [word.target, ...[...differentMeaning, ...sameMeaning].slice(0, 3)];
}

function explanationOf(word: Phrase): string {
  return word.mnemonic ? `${word.target} = ${word.english}. ${word.mnemonic}` : `${word.target} = ${word.english}`;
}

function multipleChoice(word: Phrase, words: Phrase[], kind: 'picture' | 'choose'): PracticeSetDrill {
  return {
    kind,
    emoji: kind === 'picture' ? word.emoji ?? '' : '',
    romanization: word.romanization ?? '',
    prompt: kind === 'picture' ? `Which one means "${word.english}"?` : `Which one is "${word.english}"?`,
    hint: kind === 'picture' ? word.mnemonic ?? word.romanization ?? '' : '',
    choices: shuffle(mcChoices(word, words)),
    answer: word.target,
    alternatives: [],
    explanation: explanationOf(word),
    wordTarget: word.target,
  };
}

function writing(word: Phrase, language: LanguageCode, kind: DrillKind): PracticeSetDrill {
  const definition = languageDefinition(language);
  const prompt = kind === 'script'
    ? definition.writingPrompt
    : `Write the ${definition.name} for "${word.english}".`;
  const hint = kind === 'typeHint' ? word.mnemonic ?? word.romanization ?? '' : '';
  return {
    kind,
    emoji: word.emoji ?? '',
    romanization: kind === 'script' ? word.romanization ?? '' : '',
    prompt,
    hint,
    choices: [],
    answer: word.target,
    alternatives: [],
    explanation: explanationOf(word),
    wordTarget: word.target,
  };
}

function buildDrill(word: Phrase, language: LanguageCode): PracticeSetDrill | null {
  // Build tiles are split on spaces, so only spaced multi-word phrases qualify.
  if (word.target.split(/\s+/).filter(Boolean).length < 2) return null;
  return {
    kind: 'build',
    emoji: word.emoji ?? '',
    romanization: word.romanization ?? '',
    prompt: `Build the ${languageDefinition(language).name} for "${word.english}".`,
    hint: word.romanization ?? '',
    choices: [],
    answer: word.target,
    alternatives: [],
    explanation: explanationOf(word),
    wordTarget: word.target,
  };
}

function roundKind(word: Phrase, language: LanguageCode, index: number, round: number): DrillKind {
  const definition = languageDefinition(language);
  const useScript = definition.requiresRomanization && !!word.romanization && (index + round) % 3 === 0;
  if (useScript) return 'script';
  return (index + round) % 2 === 0 ? 'typeHint' : 'typeStrict';
}

// Builds one round of drills for the given words. Each word gets a multiple
// choice drill and a writing drill, plus a build drill for multi-word phrases.
// Passing a larger `round` varies the drill kinds and order between repeats.
// `distractorPool` lets a later round re-drill a single missed word while still
// drawing multiple-choice options from the whole set.
export function buildPracticeSet(
  words: Phrase[],
  language: LanguageCode,
  round = 0,
  distractorPool: Phrase[] = words,
): PracticeSetDrill[] {
  const focus = uniqueWords(words);
  const pool = uniqueWords([...distractorPool, ...words]);
  // Multiple choice needs at least one distractor in addition to the focus.
  if (!focus.length || pool.length < 2) return [];
  const ordered = shuffle(focus);
  const drills: PracticeSetDrill[] = [];
  ordered.forEach((word, index) => {
    const mcKind = word.emoji && (index + round) % 2 === 0 ? 'picture' : 'choose';
    drills.push(multipleChoice(word, pool, mcKind));
    drills.push(writing(word, language, roundKind(word, language, index, round)));
    const build = buildDrill(word, language);
    if (build) drills.push(build);
  });
  return shuffle(drills);
}
