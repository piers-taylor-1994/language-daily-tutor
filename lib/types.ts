import type { LanguageCode } from './languages';

export type Level = 'beginner' | 'elementary' | 'intermediate';
export type SpeechLevel = 'polite' | 'casual';
export type TargetLanguage = LanguageCode;

export type Settings = { level: Level; speechLevel: SpeechLevel; strict: boolean; speechVoice: string; speechRate: number; tutorSpeechEnabled: boolean; learnerSpeechEnabled: boolean; learnerSpeechVoice: string; learnerSpeechRate: number; checkpointEvery: number; targetLanguage: TargetLanguage };

// Optional visual-memory fields: an emoji picture and a sound-based mnemonic.
export type Phrase = {
  target: string;
  english: string;
  romanization?: string;
  emoji?: string;
  mnemonic?: string;
};

export type DeckCard = Phrase & {
  id: string;
  box: number; // 0 = needs relearning, 1-6 = Leitner-style box
  due: string; // YYYY-MM-DD
  reps: number;
  lapses: number;
  addedOn: string;
  source: 'lesson' | 'roleplay' | 'summary' | 'game';
  sessionId?: string; // normal lesson session that saved this card, when known
};

// Building blocks: small pieces (a pronoun, a word, a verb stem, a particle, a form) taught one at a time.
export type BlockKind = 'pronoun' | 'noun' | 'word' | 'stem' | 'verb' | 'particle' | 'form';
export type Block = Phrase & { kind: BlockKind };
export type Piece = Block & { addedOn: string };
export type LearningUnit = { title: string; goal: string; blocks: string[] };

// A route of about 16 blocks, stored in a per-language curriculum file. abandoned: the learner switched to another route.
export type Stage = { id: string; title: string; summary: string; blocks: Block[]; units?: LearningUnit[]; abandoned?: boolean };

export type PathwayUnit = { emoji: string; title: string; goal: string; blocks: string[] };
export type PathwayLessonPreview = {
  blockTarget: string;
  title: string;
  target: string;
  english: string;
  goal: string;
  emoji: string;
};
export type PathwayOption = {
  id: string;
  theme: string;
  emoji: string;
  title: string;
  summary: string;
  units: PathwayUnit[];
  blocks: Block[];
  examples: PathwayLessonPreview[];
};

// "intro" teaches one new block. "puzzle" combines blocks the learner already knows.
export type LessonMode = 'intro' | 'puzzle';

export type Pattern = Phrase & {
  title: string;
  rule: string;
  explanation: string;
  examples: Phrase[];
};

// "levels" per lesson, easiest first. "script" is the writing-system drill.
// "translate" and "listen" ask for the English meaning of a target-language sentence.
export type DrillKind = 'picture' | 'choose' | 'build' | 'typeHint' | 'typeStrict' | 'script' | 'translate' | 'listen';

export type Drill = {
  kind: DrillKind;
  emoji: string;
  romanization: string;
  prompt: string;
  hint: string; // hidden in strict mode
  choices: string[];
  answer: string;
  alternatives: string[];
  explanation: string;
  sentence?: string; // target-language sentence for translate/listen drills
};

// A drill generated for a hand-picked word set. The word target ties every drill
// back to the word it practises so missed words can be re-drilled in a new round.
export type PracticeSetDrill = Drill & { wordTarget: string };

export type PracticeSet = { words: Phrase[]; drills: PracticeSetDrill[] };

export type CheckpointPhase = 'baseline' | 'follow-up';

// Checkpoints are hard typed recall from saved cards. Follow-ups probe weak batches.
export type CheckpointDrill = PracticeSetDrill & { phase: CheckpointPhase };
export type Checkpoint = { words: Phrase[]; drills: CheckpointDrill[] };
export type CheckpointAnswer = { target: string; ok: boolean; phase: CheckpointPhase };
export type CheckpointWeakBatch = { id: string; label: string; attempted: number; missed: string[]; total: number };

// A basic word with a picture, used by the bonus games.
export type Vocab = { target: string; english: string; romanization: string; emoji: string };

// Placement test taken before a new language's first route exists.
export type PlacementQuestion = {
  id: number;
  kind: 'choice' | 'type';
  prompt: string;
  hint: string;
  choices: string[];
  answer: string;
  alternatives: string[];
  romanization: string;
  emoji: string;
};

export type PlacementAnswer = { id: number; answer: string };

export type PlacementResult = {
  level: Level;
  summary: string;
  stages: Stage[];
  progress: Progress;
};

export type Lesson = {
  mode: LessonMode;
  block?: Block; // the new block (intro lessons)
  combines: string[]; // the known blocks a puzzle puts together
  pattern: Pattern;
  drills: Drill[];
  vocab: Vocab[];
  learningUnit?: { title: string; goal: string; step: number; total: number };
};

export type DrillResult = {
  correct: number;
  total: number;
  firstTry: number;
  bestCombo: number;
  xp: number;
  misses: { prompt: string; answer: string; guess: string }[];
  learned: Vocab[]; // words answered correctly in the bonus games
  mastery: 'ready' | 'practice';
};

export type Scenario = { id: string; title: string; character: string; setting: string; goal: string };

export type RoleplayMood = 'happy' | 'sad' | 'angry' | 'confused' | 'neutral';

export type ChatTurn = { role: 'teacher' | 'learner'; text: string; english?: string; mood?: RoleplayMood };

// said: the learner's own message. english: what it means, given when the message was judged ok.
// When not ok: saidMeaning explains what their words mean, problem says what was wrong,
// betterMeaning explains the suggested target text, and whyBetter says why it is more correct.
export type MessageFeedback = {
  ok: boolean;
  severity?: 'good' | 'awkward' | 'incorrect';
  target: string;
  note: string;
  english?: string;
  said?: string;
  saidMeaning?: string;
  problem?: string;
  betterMeaning?: string;
  whyBetter?: string;
  mood: RoleplayMood;
};

export type RoleplayReply = {
  reply: { target: string; english: string };
  feedback: MessageFeedback | null;
};

export type Summary = {
  wentWell: string;
  toFix: string;
  remember: string;
  phrases: Phrase[];
};

export type SessionRecord = {
  id?: string; // links cards added during the session to one lesson batch
  date: string;
  targetLanguage?: TargetLanguage;
  mode?: LessonMode; // missing on sessions saved before puzzles existed
  patternTitle: string;
  patternTarget?: string;
  patternEnglish?: string;
  summary: Summary;
  drillsCorrect: number;
  drillsTotal: number;
  xp: number;
};

export type Progress = {
  settings: Settings;
  setupComplete: boolean;
  placementComplete: boolean; // placement test finished for this language
  deck: DeckCard[];
  patternsCovered: string[];
  pieces: Piece[]; // building blocks the learner has practised
  sessions: SessionRecord[];
  lastCompletedDate: string | null; // most recent day with meaningful practice
  streak: number;
  xp: number;
  checkpointLessons: number; // completed normal lessons since the last checkpoint
  checkpointDue: boolean; // latched once due so interval changes cannot clear it
  checkpointSnoozedUntil: string | null; // YYYY-MM-DD; skip hides it until then
  checkpointRecent: string[]; // recently tested targets, avoided where possible
  checkpointRetests: string[]; // missed targets to retest at a later checkpoint
};
