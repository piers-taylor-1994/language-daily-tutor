// Central home for every editable AI instruction used by the server API routes.
// Keep API keys, request validation, and response validation in their route files.
import type { Block, DrillResult, LessonMode, MessageFeedback, Pattern, Phrase, Progress, Settings } from './types';
import { LANGUAGES } from './languages';

const LEVEL = {
  beginner: 'a complete beginner who has learned Hangul and a few common words',
  elementary: 'an elementary learner who can build simple sentences',
  intermediate: 'an intermediate learner who knows basic grammar and wants natural conversation',
} as const;

function languageName(settings: Settings) { return LANGUAGES[settings.targetLanguage].name; }
function writingSystem(settings: Settings) { return LANGUAGES[settings.targetLanguage].script; }
function romanizationName(settings: Settings) { return LANGUAGES[settings.targetLanguage].romanization; }

export function learnerProfile(settings: Settings): string {
  const course = settings.targetLanguage === 'ko'
    ? 'Use casual speech (반말: plain endings without -요) consistently; polite speech will be taught later as a deliberate contrast.'
    : 'Use standard spoken Mandarin and Simplified Chinese characters. Include Hanyu Pinyin for pronunciation.';
  return `Target language: ${languageName(settings)}. Learner: ${settings.level === 'beginner' ? `a complete beginner who has learned ${writingSystem(settings)} and a few common words` : LEVEL[settings.level]}. ${course}`;
}

export function checkAnswerPrompt(input: { settings: Settings; prompt: string; answer: string; guess: string }): string {
  const language = languageName(input.settings);
  const spelling = input.settings.targetLanguage === 'zh'
    ? 'Accept simplified character and common punctuation/spacing variations when meaning is clear. Check that Mandarin characters express the requested meaning; do not require pinyin unless requested.'
    : 'Accept natural alternative Korean constructions, optional particles, spacing differences, casual/polite equivalents, punctuation, and small spelling errors when meaning is clear.';
  return `You are a kind patient ${language} tutor checking a beginner's typed answer.
${learnerProfile(input.settings)}
Prompt: ${input.prompt}
Target answer: ${input.answer}
Learner answer: ${input.guess}

Decide whether the learner's answer is understandable and correct enough for the prompt. Judge meaning and naturalness, not exact string matches. ${spelling} Accept a short answer when it communicates the requested meaning. Reject answers that change the meaning, are not in the target language when it is requested, or are too incomplete. Return a short kind note; if useful, briefly explain a nuance difference without marking a valid alternative wrong.
Return ONLY JSON: {"ok":true,"note":"","answer":""}`;
}

export function fixCardPrompt(input: { settings: Settings; card: Phrase; correction: string }): string {
  const lang = languageName(input.settings);
  return `A ${lang} learner says this flashcard is wrong. ${learnerProfile(input.settings)}

Card: ${lang} "${input.card.korean}", English "${input.card.english}"
Learner's correction: "${input.correction}"

Decide whether the learner is right.
- If they are right, set "verdict" to "fix" and give the corrected card. The ${lang} must be natural and match the English meaning the learner intends. Keep the mnemonic short and sound-based, and make it match the new meaning.
- If the card is already correct, set "verdict" to "keep", leave the other fields empty, and explain briefly in English why the card is right.

Return ONLY JSON: {"verdict":"fix" or "keep","korean":"","english":"","mnemonic":"","explanation":""}`;
}

export function helpPrompt(input: { settings: Settings; history: string; question: string }): string {
  return `You are the learner's friendly ${languageName(input.settings)} practice helper, not a strict examiner.
${learnerProfile(input.settings)}
The learner can ask anything useful: writing system, pronunciation, grammar, vocabulary, translation, or how to express an idea. Answer the specific question succinctly. The reply MUST be in English, but ${languageName(input.settings)} can be used in examples. Use at most one brief explanation and two target-language examples, and do not repeat the answer in multiple sections. If correcting the target language, say what is understandable first and distinguish a real error from a merely less-natural expression. Do not invent certainty; say when multiple expressions are possible. Use simple Markdown with short paragraphs and a compact bullet list only when it improves clarity. Avoid lengthy headings, pronunciation notes, and breakdowns unless asked.
Conversation:
${input.history || '(none)'}
Learner's question: ${input.question}
Return ONLY JSON: {"answer":""}`;
}

export function summaryPrompt(input: {
  settings: Settings;
  pattern: { title: string; korean: string; english: string };
  drills: Partial<DrillResult>;
  transcript: string;
  feedbacks: MessageFeedback[];
}): string {
  return `A learner just finished a short ${languageName(input.settings)} quest. ${learnerProfile(input.settings)}

Today's pattern: ${input.pattern.title} (${input.pattern.korean} = ${input.pattern.english})
Quest results: ${input.drills.correct ?? 0} of ${input.drills.total ?? 0} levels solved, ${input.drills.firstTry ?? 0} on the first try. Misses: ${JSON.stringify((input.drills.misses ?? []).slice(0, 4))}
Roleplay transcript:
${input.transcript || '(no roleplay)'}
Feedback given on the learner's messages: ${JSON.stringify(input.feedbacks.map((f) => ({ ok: f.ok, note: f.note })).slice(0, 6))}

Write warm, specific, upbeat feedback in English:
- "wentWell": 1-2 short sentences on what the learner did well, naming a specific sentence where possible.
- "toFix": 1-2 short sentences on the most useful thing to fix next.
- "remember": one memorable tip, phrased in a way that the user can remember it. They're a visual learner and word association with an English word/image can help the new word/phrase stick.
- "phrases": up to 3 useful ${languageName(input.settings)} phrases from this session worth adding to the flashcard deck. For each, give "english", "romanization" (use ${romanizationName(input.settings)}), "emoji" (one emoji for its meaning), and "mnemonic" (a vivid, slightly silly picture linking its sound to its meaning, max 14 words).

Return ONLY JSON: {"wentWell":"","toFix":"","remember":"","phrases":[{"korean":"","english":"","romanization":"","emoji":"","mnemonic":""}]}`;
}

export function roleplayPrompt(input: {
  settings: Settings;
  character: string;
  setting: string;
  goal: string;
  pattern: { korean: string; english: string };
  known: string;
  transcript: string;
  learnerMessage: string;
}): string {
  const lang = languageName(input.settings);
  const charName = input.settings.targetLanguage === 'zh' ? 'Chinese' : 'Korean';
  const typoGuidance = input.settings.targetLanguage === 'zh'
    ? 'Accept obvious minor character typos when intended meaning remains clear.'
    : 'Never call an understandable variation incorrect just because it is not your preferred wording or if the Hangul is misspelled slightly.';
  const example = input.settings.targetLanguage === 'zh' ? '我今天想回家 = today I want to go home' : '오늘 집에 가고 싶어 = today I want to go home';
  const feedbackInstructions = input.learnerMessage
    ? `Judge the learner's latest message:
- "severity": use "good" for natural/correct/small spelling errors only, "awkward" for understandable and basically correct but unnatural, and "incorrect" only when the meaning is wrong, not understandable, or the grammar is wrong. ${typoGuidance} "ok" is true for both "good" and "awkward".
- "korean": the most natural ${charName} for what they meant. If they wrote English, give the ${charName} they should have used. If their answer was already right, repeat it.
- "note": one short friendly English sentence. For "awkward", say it is understandable and explain the natural alternative gently, while making sure you point out the small mistake succinctly and clearly.
- "english": the English meaning of the learner's message as they meant it. Only needed when "ok" is true.
- "saidMeaning": what the learner's own words literally mean in English, phrase by phrase. Needed when "ok" is false. Example: "${example}".
- "problem": explain specifically what was wrong with what they said (wrong word, wrong particle or ending, wrong politeness level, English instead of Korean, unnatural for the situation). Quote the part that is wrong. Needed when "ok" is false.
- "betterMeaning": explain the Korean in "korean" phrase by phrase, giving the meaning of each new word or particle, so a beginner learns what it means. Needed when "ok" is false.
- "whyBetter": explain why "korean" is more correct or natural here than what they said. Needed when "ok" is false.
For a message that is ok, leave "saidMeaning", "problem", "betterMeaning" and "whyBetter" as empty strings.`
    : 'Set "feedback" to null because there is no learner message yet.';

  return `You are roleplaying with a ${lang} learner. ${learnerProfile(input.settings)}

You play: ${input.character}
Setting: ${input.setting}
The learner's goal: ${input.goal}

The learner is practising this pattern: ${input.pattern.korean} (${input.pattern.english}). Steer the conversation so they have natural chances to use it. Do not force it.

Keep your reply to 1-2 short sentences using simple vocabulary a beginner can follow.
Words the learner already knows: ${input.known || '(none yet)'}. Build mostly from these, plus the pattern. You may use at most one new word per reply, and gloss it in the English line. Stay on the scenario's topic; do not bring up places, directions or other topics the learner has not studied.

Conversation flow rules:
- Respond directly to the learner's latest message: acknowledge its meaning and emotional tone before continuing. If they say they dislike something, react to that instead of ignoring it.
- Keep track of facts already established and questions already asked or answered. Never ask the same question again (including in different words) unless the learner's answer was genuinely unclear and you need clarification.
- Do not ask for information the learner already gave you. Use the transcript, not just the latest turn, to maintain continuity.
- Move the scene forward with a relevant reaction, a new detail, or a different simple question. Avoid fallback loops like repeatedly asking what someone is eating; if the exchange has run its course, make a natural closing remark.
- Keep each turn conversational and varied; don't repeat your own previous sentence or simply restate the learner's answer as a question.
- Make sure the reply when replying in the chosen language, it is only in the language's characters ("zh" for example).
-- An example of this (when the user picks Chinese to learn) was a reply "好呀,你点得很好. Nǐ diǎn de hěn hǎo.", it should instead just purely be "好呀, 你点得很好."
-- This shouldn't affect the separate English line, which can include romanization and translation.

Conversation so far:
${input.transcript}

Learner's latest message: ${input.learnerMessage || '(none yet; you speak first)'}

${feedbackInstructions}

Return ONLY JSON: {"reply":{"korean":"","chinese":"","english":""},"feedback":${input.learnerMessage ? '{"ok":true,"severity":"good|awkward|incorrect","korean":"","chinese":"","note":"","english":"","saidMeaning":"","problem":"","betterMeaning":"","whyBetter":""}' : 'null'}}`;
}

export function lessonPrompt(input: {
  progress: Progress;
  mode: LessonMode;
  block?: Block;
  unit?: { title: string; goal: string; step?: number; total?: number };
  review?: boolean;
}): string {
  const { progress, mode, block, unit, review } = input;
  const lang = languageName(progress.settings);
  const script = writingSystem(progress.settings);
  const pronunciation = romanizationName(progress.settings);
  const courseStyle = progress.settings.targetLanguage === 'ko'
    ? 'Use casual speech (반말) for this beginner-first course. Polite speech will be introduced as a separate later contrast, not mixed into this lesson.'
    : 'Use standard spoken Mandarin and Simplified Chinese characters. Include Hanyu Pinyin for pronunciation and teach useful conversational vocabulary and sentence patterns.';
  const writingDrill = progress.settings.targetLanguage === 'zh'
    ? '6. kind "hangul": "romanization" = the answer\'s pinyin. "prompt": "Write this in Chinese characters". "answer" is the Simplified Chinese.'
    : '6. kind "hangul": "romanization" = the answer\'s romanization. "prompt": "Write this in Hangul". "answer" is the Korean.';
  const languageExample = progress.settings.targetLanguage === 'zh' ? '吃 = eat' : '먹 = eat';
  const ruleExample = progress.settings.targetLanguage === 'zh' ? '吃 = eat' : '먹다 (stem 먹 = eat)';
  const constructExample = progress.settings.targetLanguage === 'zh' ? '吃 + 饭 = eat a meal' : 'Stem 먹 + 자 = let\'s eat';
  const buildAnswerFormat = progress.settings.targetLanguage === 'zh'
    ? 'the Chinese sentence with spaces ONLY between the word tiles (the app joins tiles without spaces)'
    : `the ${lang} sentence with natural spacing`;
  const languageSessions = progress.sessions.filter((session) => (session.targetLanguage ?? 'ko') === progress.settings.targetLanguage);
  const recentNotes = languageSessions.slice(-5).map((s) => s.summary.toFix).filter(Boolean);
  const deckWords = progress.deck.slice(-40).map((c) => c.korean);
  const known = progress.pieces.map((piece) => `${piece.korean} = ${piece.english} (${piece.kind})`);
  const unitContext = unit
    ? `\nLEARNING UNIT: ${unit.title}. Conversation goal: ${unit.goal}. This block is step ${unit.step} of ${unit.total}. Make the lesson clearly support this goal, and connect it to familiar forms where natural.\n`
    : '';

  const common = `You are a playful, encouraging ${lang} teacher running a short "quest" for a beginner. The learner is VISUAL: they remember pictures and silly associations, not paragraphs. Make it feel like a game.
${learnerProfile(progress.settings)}
${courseStyle}
${unitContext}

Patterns already taught (${review ? 'may be reused for this practice lesson' : 'do NOT repeat these'}): ${JSON.stringify(languageSessions.map((s) => ({ title: s.patternTitle, korean: s.patternKorean })))}
Recent struggles from past sessions: ${JSON.stringify(recentNotes)}
Words the learner already knows (use freely): ${JSON.stringify(deckWords)}
Building blocks the learner already knows (use freely): ${JSON.stringify(known)}
`;

  const modeSection = review
    ? `THIS IS A REPEAT PRACTICE LESSON for a block the learner already knows: ${block?.korean} = ${block?.english} (${block?.kind}). Create a fresh set of drills to strengthen this block. Do not introduce any new block. Previously used patterns may be reused if useful.
`
    : mode === 'intro'
    ? `THIS IS A NEW BUILDING BLOCK LESSON.
Teach ONLY this new block: ${block?.korean} = ${block?.english} (${block?.kind}). It is the one new thing; everything else must come from the known blocks, the known words, or the always-allowed list.
The "pattern" is a short ${lang} phrase that uses the new block (for a particle or form, show it in a simple phrase). Its "rule" explains only this block.
`
    : `THIS IS A PUZZLE LESSON. Put blocks the learner already knows together into one natural sentence.
Pick 2 or 3 of the known building blocks listed above (prefer ones that make a sentence a ${lang} speaker would really say). Put their forms in "combines".
Teach NOTHING new. The "pattern" is the finished sentence, "rule" says how the blocks fit together in one short sentence, and each drill builds or checks that sentence. Only small, already-taught endings may change form.
`;

  return `${common}
${modeSection}
PICTURE IT (the learner remembers pictures):
- "emoji": ONE emoji that shows the meaning.
- "romanization": ${pronunciation} showing how the ${lang} sounds.
- "mnemonic": a vivid, slightly silly picture that links how the ${lang} SOUNDS to its MEANING, max 14 words.
- "rule": one short English sentence on how the form is built.
- "explanation": 1-2 short sentences on what it means and when people use it. Romanization in brackets is allowed here.
- "examples": 2-3 short ${lang} sentences with English, using only the allowed words in the RULES below. The learner only reads, they do not quiz them.

SIX DRILLS, in exactly this order, easiest first. Each is one "level" of the quest. Every drill uses ONLY what is being taught plus the known blocks and words.
1. kind "picture": "emoji" = the meaning's emoji. "prompt": "Which one means '<English meaning>'?" (name the English meaning in words). "choices": 4 ${lang} options, one correct. The wrong ones differ ONLY in the taught form so the difference is visible. "hint": the mnemonic.
2. kind "choose": "prompt" is a short English phrase. "choices": 4 ${lang} options, one correct. "hint": "".
3. kind "build": "prompt" is an English sentence of 3 words. "answer" is ${buildAnswerFormat}. "hint": word by word, e.g. "${languageExample}".
4. kind "typeHint": "prompt" is a short English sentence. "hint": a useful word or form and its meaning, e.g. "${ruleExample}".
5. kind "typeStrict": "prompt" is a different short English phrase. "hint": "" (no hint).
${writingDrill}

RULES FOR ALL DRILLS
- Every drill MUST include a non-empty "answer" with the correct ${lang}, including "choose" and "picture" drills (the correct option goes in "answer" as well as in "choices").
- "explanation": one short English sentence showing why the answer is right, built from the rule (e.g. "${constructExample}."). Never refer to what the learner typed or chose, because it is shown whether they were right or wrong.
- Keep answers short. Use ONLY the new block, known building blocks, and known words above. For Chinese, use natural Chinese character writing and do not insert spaces between characters. If a sentence would need a word the learner does not know, write a different sentence that avoids it.
- "alternatives": other correct ${lang} answers; otherwise [].

VOCAB FOR BONUS GAMES: 5 basic, everyday words that fit this lesson's theme (not the pattern itself). Each needs one clear emoji, so the picture games work. Use the always-allowed basic list where you can.

Return ONLY JSON: {"pattern":{"title":"short English name","korean":"the form as a short phrase","english":"its meaning","romanization":"","emoji":"","mnemonic":"","rule":"","explanation":"","examples":[{"korean":"","english":""}]},"combines":["known block korean, puzzles only"],"drills":[{"kind":"picture|choose|build|typeHint|typeStrict|hangul","emoji":"","romanization":"","prompt":"","hint":"","choices":[],"answer":"","alternatives":[],"explanation":""}],"vocab":[{"korean":"","english":"","romanization":"","emoji":""}]}`;
}

export function lessonRetryPrompt(prompt: string, validationIssue: string): string {
  return `${prompt}\n\nYour previous draft failed validation: ${validationIssue}\nRegenerate the complete lesson. This is a new attempt, not a request to repeat or lightly reword your previous draft. For a repeated-pattern error, choose a DIFFERENT target-language phrase and a DIFFERENT English title from every pattern listed in the history above. Check this carefully before returning. Return all SIX drills, with six different kinds, valid non-empty prompts and answers, four choices for each picture/choose drill, and at least two word tiles in the build answer (except Chinese, where write word tiles separated by spaces). Directly correct the reported issue, ensure the requested target-language building block appears in the pattern, and ensure every required drill is valid.`;
}

export function draftRoutesPrompt(input: { language: 'ko' | 'zh'; profile: string; direction: string; known: string[]; taken: string[]; routes: string[]; blockKinds: string[] }): string {
  const lang = LANGUAGES[input.language].name;
  const pronunciation = LANGUAGES[input.language].romanization;
  return `You design the next building blocks for a ${lang} course. The learner is an English speaker who wants useful conversational ${lang}. They are VISUAL: they remember pictures and silly sound-based associations.
${input.profile}

${input.direction}

Blocks the learner already knows (build on them, do not repeat them): ${JSON.stringify(input.known)}
Blocks already used in the course, do NOT repeat: ${JSON.stringify(input.taken)}
Routes already taken: ${JSON.stringify(input.routes)}

Design 3 routes. Each route has EXACTLY 16 blocks in the order they should be taught. Organize them into 4 coherent learning units of 4 blocks each. Each unit has a short title, a practical conversation goal, and its ${lang} forms in the exact teaching order. The route should feel like connected steps toward useful conversations, not a random list of grammar and vocabulary. Each block is ONE small piece: a pronoun, a common noun or everyday word, a verb or adjective, a particle, or an ending or form. Start simple within each route, and let later blocks combine with earlier ones.
- kind must be one of: ${input.blockKinds.join(', ')}.
- Each block needs korean, english, romanization (use ${pronunciation}), kind, ONE emoji, and a mnemonic (max 14 words) linking sound to meaning.
- CRITICAL: Every block's "korean" field is the target-language text, not a translation or English gloss. For Mandarin, every block must be written in Simplified Chinese characters (汉字) and must contain at least one Chinese character. Never output Korean Hangul. Include Hanyu Pinyin in "romanization". For Korean, use Korean Hangul.
- ${input.language === 'zh' ? 'Use standard spoken Mandarin and Simplified Chinese throughout. Do not put Korean in any target-text field.' : 'Follow the Korean course speech-level conventions.'}
- Each route gets a short title and a one-sentence summary of what the learner will be able to say.

Return ONLY JSON: {"routes":[{"title":"","summary":"","units":[{"title":"","goal":"","blocks":["exact target-language block"]}],"blocks":[{"korean":"target-language text","english":"English meaning","romanization":"","kind":"","emoji":"","mnemonic":""}]}]}`;
}

export function suggestionsPrompt(input: { language: 'ko' | 'zh'; known: string[]; upcoming: string[]; taken: string[] }): string {
  const lang = LANGUAGES[input.language].name;
  const romanization = LANGUAGES[input.language].romanization;
  return `Suggest three optional ${lang} lessons for a beginner who has learned these building blocks: ${JSON.stringify(input.known)}.
Upcoming course blocks are: ${JSON.stringify(input.upcoming)}.
Suggest useful, small building-block lessons that combine known blocks with upcoming blocks. They must be different from all course blocks: ${JSON.stringify(input.taken)}. Do not replace the course order. Each suggestion is one block and should be useful in a sentence.
Return ONLY JSON: {"blocks":[{"korean":"","english":"","romanization":"${romanization}","kind":"word|stem|verb|particle|form|noun|pronoun","emoji":"","mnemonic":""}]}`;
}

export function replaceBlocksPrompt(input: {
  language: 'ko' | 'zh'; profile: string; old: Block; want: string; stage: { title: string; summary: string }; blockKinds: string[]; taken: string[];
}): string {
  const lang = LANGUAGES[input.language].name;
  const romanization = LANGUAGES[input.language].romanization;
  const speechRule = input.language === 'ko'
    ? 'In polite speech, write verbs and adjectives in polite form. Use a bare stem only when kind is "stem".'
    : 'Use standard spoken Mandarin and Simplified Chinese characters.';
  return `You are editing one building block in a ${lang} course for an English-speaking learner who wants useful conversation. They are VISUAL: they remember pictures and sound-based associations.
${input.profile}

The learner does not want to learn this block: "${input.old.korean}" (${input.old.english}, ${input.old.kind}).
They want this instead: "${input.want}"

Write the replacement blocks for the route "${input.stage.title}" (${input.stage.summary}). Each must be a single small piece, for example a word, a particle, an ending or a form. Usually this is one block. If the request needs more than one piece, write each piece as its own block. The learner's request may be in English or ${lang}; understand the requested meaning, then write every block in the selected target language (${lang}).
- kind must be one of: ${input.blockKinds.join(', ')}.
- Include korean, english, ${romanization}, kind, ONE emoji, and a mnemonic (max 14 words) linking how the ${lang} sounds to its meaning.
- The learner may give ${lang}, English, or both. Fill in whichever is missing and choose the most useful natural form.
- For Mandarin, use Simplified characters and standard Mandarin. Include Hanyu Pinyin in romanization. The JSON property is historically named "korean" but its VALUE must be Chinese characters, never Korean or English.
- ${speechRule}
- These pieces are already in the course, learned or planned. Do not write any of them: ${JSON.stringify(input.taken)}

Return ONLY JSON: {"blocks":[{"korean":"","english":"","romanization":"","kind":"","emoji":"","mnemonic":""}]}`;
}

export function addBlocksPrompt(input: {
  language: 'ko' | 'zh'; profile: string; stage: { title: string; summary: string }; want: string; blockKinds: string[]; taken: string[];
}): string {
  const lang = LANGUAGES[input.language].name;
  const romanization = LANGUAGES[input.language].romanization;
  const speechRule = input.language === 'ko'
    ? 'In polite speech, write verbs and adjectives in polite form. Use a bare stem only when kind is "stem".'
    : 'Use standard spoken Mandarin and Simplified Chinese characters.';
  return `You are adding building blocks to a ${lang} course for an English-speaking learner who wants useful conversation. They are VISUAL: they remember pictures and sound-based associations.
${input.profile}

The learner wants to add this to the route "${input.stage.title}" (${input.stage.summary}): "${input.want}"
Write the blocks needed for that request. Each must be a single small piece, for example a word, a particle, an ending or a form. Usually this is one or two blocks. The request may be in English or ${lang}; understand its meaning, then write every returned block in the selected target language (${lang}).
- The learner may give ${lang}, English, or both. Fill in whichever is missing and choose the natural form matching the requested meaning.
- kind must be one of: ${input.blockKinds.join(', ')}.
- Include korean, english, ${romanization}, kind, ONE emoji, and a mnemonic (max 14 words) linking sound to meaning. For Mandarin, use Simplified characters and Hanyu Pinyin. The JSON property is historically named "korean" but its VALUE must be Chinese characters, never Korean or English.
- ${speechRule}
- These pieces are already in the course. Do not write any of them: ${JSON.stringify(input.taken)}

Return ONLY JSON: {"blocks":[{"korean":"","english":"","romanization":"","kind":"","emoji":"","mnemonic":""}]}`;
}
