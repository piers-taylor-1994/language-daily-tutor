// Central home for every editable AI instruction used by the server API routes.
// Keep API keys, request validation, and response validation in their route files.
import type { Block, DrillResult, LessonMode, MessageFeedback, Phrase, Progress, Settings } from './types';
import { languageDefinition, type LanguageCode, type LanguageDefinition } from './languages';

const LEVEL = {
  beginner: 'a complete beginner',
  elementary: 'an elementary learner who can build simple sentences',
  intermediate: 'an intermediate learner who knows basic grammar and wants natural conversation',
} as const;

function definition(settings: Settings): LanguageDefinition {
  return languageDefinition(settings.targetLanguage);
}

function speakingRegister(settings: Settings): string {
  return settings.speechLevel === 'polite'
    ? 'Prefer the polite or formal register where the language distinguishes it.'
    : 'Prefer the everyday informal register where the language distinguishes it.';
}

function writingRule(language: LanguageDefinition): string {
  return `Write ${language.name} in ${language.characters}. Never use another language's script for target text.`;
}

function spacingRule(language: LanguageDefinition): string {
  return language.wordSpacing === 'none'
    ? `Do not put spaces between words in ${language.name}; the app joins word tiles without spaces.`
    : `Use natural spacing between words in ${language.name}.`;
}

function pronunciationRule(language: LanguageDefinition): string {
  return language.requiresRomanization
    ? `Include ${language.romanization} for pronunciation.`
    : `${language.romanization} is optional; omit it when a word is straightforward.`;
}

export function learnerProfile(settings: Settings): string {
  const language = definition(settings);
  const level = settings.level === 'beginner'
    ? `a complete beginner who has learned ${language.script} and a few common words (${language.starterLevel})`
    : LEVEL[settings.level];
  return `Target language: ${language.name} (${language.nativeName}). Script: ${language.script}. Learner: ${level}. ${language.courseGuidance} ${speakingRegister(settings)}`;
}

export function checkAnswerPrompt(input: { settings: Settings; prompt: string; answer: string; guess: string; direction?: 'target' | 'english'; source?: string }): string {
  const language = definition(input.settings);
  if (input.direction === 'english') {
    return `You are a kind patient ${language.name} tutor checking a beginner's typed English translation.
${learnerProfile(input.settings)}
Task: ${input.prompt}
${input.source ? `Target-language sentence: ${input.source}\n` : ''}Expected English meaning: ${input.answer}
Learner's English answer: ${input.guess}

Decide whether the learner's English answer communicates the same meaning as the target-language sentence. Judge meaning, not exact wording. Accept natural English paraphrases, contractions, and small spelling or punctuation mistakes. Reject answers that change the meaning, leave out important information, or repeat ${language.name} text instead of translating it. Return a short kind note; if useful, briefly explain a nuance difference without marking a valid alternative wrong.
Return ONLY JSON: {"ok":true,"note":"","answer":""}`;
  }
  return `You are a kind patient ${language.name} tutor checking a beginner's typed answer.
${learnerProfile(input.settings)}
Prompt: ${input.prompt}
Target answer: ${input.answer}
Learner answer: ${input.guess}

Decide whether the learner's answer is understandable and correct enough for the prompt. Judge meaning and naturalness, not exact string matches. ${language.spellingGuidance} ${spacingRule(language)} Accept a short answer when it communicates the requested meaning. Reject answers that change the meaning, are not in ${language.name} when it is requested, or are too incomplete. Return a short kind note; if useful, briefly explain a nuance difference without marking a valid alternative wrong.
Return ONLY JSON: {"ok":true,"note":"","answer":""}`;
}

export function fixCardPrompt(input: { settings: Settings; card: Phrase; correction: string }): string {
  const language = definition(input.settings);
  return `A ${language.name} learner says this flashcard is wrong. ${learnerProfile(input.settings)}

Card: ${language.name} "${input.card.target}", English "${input.card.english}"
Learner's correction: "${input.correction}"

Decide whether the learner is right.
- If they are right, set "verdict" to "fix" and give the corrected card. The target text must be natural ${language.name} and match the English meaning the learner intends. Keep the mnemonic short and sound-based, and make it match the new meaning.
- If the card is already correct, set "verdict" to "keep", leave the other fields empty, and explain briefly in English why the card is right.

Return ONLY JSON: {"verdict":"fix" or "keep","target":"","english":"","mnemonic":"","explanation":""}`;
}

export function helpPrompt(input: { settings: Settings; history: string; question: string }): string {
  const language = definition(input.settings);
  return `You are the learner's friendly ${language.name} practice helper, not a strict examiner.
${learnerProfile(input.settings)}
The learner can ask anything useful: writing system, pronunciation, grammar, vocabulary, translation, or how to express an idea. Answer the specific question succinctly. The reply MUST be in English, but ${language.name} can be used in examples. Use at most one brief explanation and two target-language examples, and do not repeat the answer in multiple sections. If correcting the target language, say what is understandable first and distinguish a real error from a merely less-natural expression. Do not invent certainty; say when multiple expressions are possible. Use simple Markdown with short paragraphs and a compact bullet list only when it improves clarity. Avoid lengthy headings, pronunciation notes, and breakdowns unless asked.
Conversation:
${input.history || '(none)'}
Learner's question: ${input.question}
Return ONLY JSON: {"answer":""}`;
}

export function summaryPrompt(input: {
  settings: Settings;
  pattern: { title: string; target: string; english: string };
  drills: Partial<DrillResult>;
  transcript: string;
  feedbacks: MessageFeedback[];
}): string {
  const language = definition(input.settings);
  return `A learner just finished a short ${language.name} quest. ${learnerProfile(input.settings)}

Today's pattern: ${input.pattern.title} (${input.pattern.target} = ${input.pattern.english})
Quest results: ${input.drills.correct ?? 0} of ${input.drills.total ?? 0} levels solved, ${input.drills.firstTry ?? 0} on the first try. Misses: ${JSON.stringify((input.drills.misses ?? []).slice(0, 4))}
Roleplay transcript:
${input.transcript || '(no roleplay)'}
Feedback given on the learner's messages: ${JSON.stringify(input.feedbacks.map((f) => ({ ok: f.ok, note: f.note })).slice(0, 6))}

Write warm, specific, upbeat feedback in English:
- "wentWell": 1-2 short sentences on what the learner did well, naming a specific sentence where possible.
- "toFix": 1-2 short sentences on the most useful thing to fix next.
- "remember": one memorable tip, phrased in a way that the user can remember it. They're a visual learner and word association with an English word/image can help the new word/phrase stick.
- "phrases": up to 3 useful ${language.name} phrases from this session worth adding to the flashcard deck. For each, give "english", "romanization" (${language.requiresRomanization ? `required ${language.romanization}` : `optional ${language.romanization}`}), "emoji" (one emoji for its meaning), and "mnemonic" (a vivid, slightly silly picture linking its sound to its meaning, max 14 words).

Return ONLY JSON: {"wentWell":"","toFix":"","remember":"","phrases":[{"target":"","english":"","romanization":"","emoji":"","mnemonic":""}]}`;
}

export function roleplayPrompt(input: {
  settings: Settings;
  character: string;
  setting: string;
  goal: string;
  pattern: { target: string; english: string };
  known: string;
  transcript: string;
  learnerMessage: string;
  askedQuestions?: string[];
}): string {
  const language = definition(input.settings);
  const example = language.promptExamples.sentence;
  const targetOnlyRule = `In every target-language field ("reply.target" and "feedback.target"), write ONLY ${language.name} in ${language.characters}. Never put ${language.romanization}, English, transliteration, or a vocabulary gloss like "English = target" inside a target-language field.`;
  const feedbackInstructions = input.learnerMessage
    ? `Judge the learner's latest message:
- "severity": use "good" for natural/correct/small spelling errors only, "awkward" for understandable and basically correct but unnatural, and "incorrect" only when the meaning is wrong, not understandable, or the grammar is wrong. ${language.spellingGuidance} "ok" is true for both "good" and "awkward".
- "target": the most natural ${language.name} for what they meant, in ${language.characters} only; do not include ${language.romanization} or English. If they wrote English, give the ${language.name} they should have used. If their answer was already right, repeat it.
- "note": one short friendly English sentence. For "awkward", say it is understandable and explain the natural alternative gently, while making sure you point out the small mistake succinctly and clearly.
- "english": the English meaning of the learner's message as they meant it, written in plain English with no ${language.name} characters or ${language.romanization}. Only needed when "ok" is true.
- "saidMeaning": what the learner's own words literally mean in English, phrase by phrase. Needed when "ok" is false. Example: "${example}".
- "problem": explain specifically what was wrong with what they said (wrong word, wrong particle or ending, wrong politeness level, English instead of ${language.name}, unnatural for the situation). Quote the part that is wrong. Needed when "ok" is false.
- "betterMeaning": explain the ${language.name} in "target" phrase by phrase, giving the meaning of each new word or particle, so a beginner learns what it means. Needed when "ok" is false.
- "whyBetter": explain why "target" is more correct or natural here than what they said. Needed when "ok" is false.
- "mood": in response to what the learner has sent, send an emotion that reflects the impression given off. The options are happy|sad|angry|confused|neutral.
For a message that is ok, leave "saidMeaning", "problem", "betterMeaning" and "whyBetter" as empty strings.`
    : 'Set "feedback" to null because there is no learner message yet.';

  return `You are roleplaying with a ${language.name} learner. ${learnerProfile(input.settings)}

You play: ${input.character}
Setting: ${input.setting}
The learner's goal: ${input.goal}

The learner is practising this pattern: ${input.pattern.target} (${input.pattern.english}). The pattern is mandatory vocabulary to weave in when it fits naturally. Use it at most once in your own speech, you may ask a question just to make the learner say it, but do not keep steering back to it if the user has missed an opportunity to say it. Once the learner has had a chance to use it, follow the learner's lead. The conversation should feel authentic, as if two people are talking in real life.

Keep your reply to 1-2 short sentences using simple vocabulary a beginner can follow.
Words the learner already knows: ${input.known || '(none yet)'}. Build mostly from these, plus the pattern. You may use at most one new word per reply; translate the whole reply naturally in "reply.english" and explain that new word within the English translation, not as a separate vocabulary entry or "word = target" pair. Stay on the scenario's topic; do not bring up places, directions or other topics the learner has not studied.

Conversation flow rules:
- Respond directly to the learner's latest message. Read it literally, including negation and emotion, and keep its subject: if they say they dislike coffee, respond about coffee; never swap in a related word (such as tea) or flip like/dislike. Acknowledge its meaning and emotional tone before continuing.
- Keep track of every fact, question, and answer in the conversation. NEVER repeat, copy, or paraphrase an earlier tutor line or question. Questions already asked: ${input.askedQuestions?.length ? input.askedQuestions.map((q) => `"${q}"`).join(', ') : '(none yet)'}.
- Do not ask for information the learner already gave you. Use the transcript, not just the latest turn, to maintain continuity.
- Ask at most one question in a reply. If the learner answered your last question, do not stay on that topic: react and add a new detail, or move to a different simple topic. If a topic has been covered for two turns, let it go.
- If the learner's message is unclear or off-topic, acknowledge that briefly and ask a different, simpler choice question or offer two options. Never repeat your previous question verbatim.
- Move the scene forward with a relevant reaction, a new detail, or a different simple question. Avoid fallback loops like repeatedly asking about eating, sleeping, or breakfast; if the exchange has run its course, make a natural closing remark.
- Keep each turn conversational and varied; don't repeat your own previous sentence or simply restate the learner's answer as a question.
- ${targetOnlyRule}
- Write "reply.target" as the dialogue only, with no ${language.romanization}, English, or translation beside it.
- Write "reply.english" as a natural, complete English translation of "reply.target", in plain English only: no ${language.name} characters, no ${language.romanization}, and no gloss pairs.
- Every reply must use the correct script and characters for ${language.name}: ${language.characters}. Don't mix scripts.

Conversation so far:
${input.transcript}

Learner's latest message: ${input.learnerMessage || '(none yet; you speak first)'}

${feedbackInstructions}

Return ONLY JSON: {"reply":{"target":"","english":""},"feedback":${input.learnerMessage ? '{"ok":true,"severity":"good|awkward|incorrect","target":"","note":"","english":"","saidMeaning":"","problem":"","betterMeaning":"","whyBetter":"", "mood":""}' : 'null'}}`;
}

export function roleplayRetryPrompt(prompt: string, validationIssue: string): string {
  return `${prompt}\n\nYour previous reply failed validation: ${validationIssue}\nRegenerate the complete JSON reply. Follow the target and English field rules exactly: "reply.target" and "feedback.target" must contain only target-language text in the target script, with no pinyin, romanization, transliteration, English translations, or "word = target" glosses. "reply.english" must be a full natural English translation with no target-language characters, pinyin, romanization, or gloss pairs. If the issue is repetition or conversational continuity, respond to the learner's latest message and move the conversation forward with a fresh reaction or detail instead of repeating an earlier line or question. Return the complete JSON object.`;
}

export function lessonPrompt(input: {
  progress: Progress;
  mode: LessonMode;
  block?: Block;
  unit?: { title: string; goal: string; step?: number; total?: number };
  review?: boolean;
  courseContext?: string;
}): string {
  const { progress, mode, block, unit, review, courseContext } = input;
  const language = definition(progress.settings);
  const { word: languageExample, rule: ruleExample, construct: constructExample } = language.promptExamples;
  // A romanization-to-script drill only makes sense when the script differs from
  // the romanization. For Latin-script languages it just looks like a mistranslation.
  const scriptDrill = language.requiresRomanization
    ? `6. kind "script": "romanization" = the answer's ${language.romanization}. "prompt": "${language.writingPrompt}". "answer" is the ${language.name} text in ${language.characters}.`
    : '';
  const translateNumber = language.requiresRomanization ? 7 : 6;
  const listenNumber = translateNumber + 1;
  const drillCount = language.requiresRomanization ? 'EIGHT' : 'SEVEN';
  const drillKinds = language.requiresRomanization ? 'picture|choose|build|typeHint|typeStrict|script|translate|listen' : 'picture|choose|build|typeHint|typeStrict|translate|listen';
  const sentenceSubject = mode === 'puzzle' ? 'the lesson’s sentence pattern' : `the new block "${block?.target ?? ''}"`;
  const englishDrill = (number: number, kind: 'translate' | 'listen', extra: string) =>
    `${number}. kind "${kind}": "sentence" is a short, natural ${language.name} sentence in ${language.characters} that clearly uses ${sentenceSubject} and ONLY the allowed words. ${extra} "prompt": "${kind === 'translate' ? 'Translate the sentence into English.' : 'Listen and type the English meaning.'}" "answer" is its natural English translation in plain English with no ${language.name} characters or ${language.romanization}; "alternatives": other acceptable English translations; "choices": []; "hint": ""; "emoji": ""; "romanization": "".`;
  const buildAnswerFormat = language.wordSpacing === 'none'
    ? `the ${language.name} sentence with spaces ONLY between the word tiles (the app joins tiles without spaces)`
    : `the ${language.name} sentence with natural spacing`;
  const languageSessions = progress.sessions.filter((session) => (session.targetLanguage ?? progress.settings.targetLanguage) === progress.settings.targetLanguage);
  const recentNotes = languageSessions.slice(-5).map((s) => s.summary.toFix).filter(Boolean);
  const deckWords = progress.deck.slice(-40).map((c) => c.target);
  const known = progress.pieces.map((piece) => `${piece.target} = ${piece.english} (${piece.kind})`);
  const unitContext = unit
    ? `\nLEARNING UNIT: ${unit.title}. Conversation goal: ${unit.goal}. This block is step ${unit.step} of ${unit.total}. Make the lesson clearly support this goal, and connect it to familiar forms where natural.\n`
    : '';

  const common = `You are a playful, encouraging ${language.name} teacher running a short "quest" for a beginner. The learner is VISUAL: they remember pictures and silly associations, not paragraphs. Make it feel like a game.
${learnerProfile(progress.settings)}
${language.courseGuidance}
${unitContext}
${courseContext ? `\nCOURSE-WIDE DIRECTION:\n${courseContext}\n` : ''}

Patterns already taught (${review ? 'may be reused for this practice lesson' : 'do NOT repeat these'}): ${JSON.stringify(languageSessions.map((s) => ({ title: s.patternTitle, target: s.patternTarget })))}
Recent struggles from past sessions: ${JSON.stringify(recentNotes)}
Words the learner already knows (use freely): ${JSON.stringify(deckWords)}
Building blocks the learner already knows (use freely): ${JSON.stringify(known)}
`;

  const modeSection = review
    ? `THIS IS A REPEAT PRACTICE LESSON for a block the learner already knows: ${block?.target} = ${block?.english} (${block?.kind}). Create a fresh set of drills to strengthen this block. Do not introduce any new block. Previously used patterns may be reused if useful.
`
    : mode === 'intro'
    ? `THIS IS A NEW BUILDING BLOCK LESSON.
Teach ONLY this new block: ${block?.target} = ${block?.english} (${block?.kind}). It is the one new thing; everything else must come from the known blocks, the known words, or the always-allowed list.
The "pattern" is a short ${language.name} phrase that uses the new block (for a particle or form, show it in a simple phrase). Its "rule" explains only this block.
`
    : `THIS IS A PUZZLE LESSON. Put blocks the learner already knows together into one natural sentence.
Pick 2 or 3 of the known building blocks listed above (prefer ones that make a sentence a ${language.name} speaker would really say). Put their forms in "combines".
Teach NOTHING new. The "pattern" is the finished sentence, "rule" says how the blocks fit together in one short sentence, and each drill builds or checks that sentence. Only small, already-taught endings may change form.
`;

  return `${common}
${modeSection}
PICTURE IT (the learner remembers pictures):
- "emoji": ONE emoji that shows the meaning.
- "romanization": ${language.romanization} showing how the ${language.name} sounds.
- "mnemonic": a vivid, slightly silly picture that links how the ${language.name} SOUNDS to its MEANING, max 14 words.
- "rule": one short English sentence on how the form is built.
- "explanation": 1-2 short sentences on what it means and when people use it. Romanization in brackets is allowed here.
- "examples": 2-3 short ${language.name} sentences with English, using only the allowed words in the RULES below. The learner only reads, they do not quiz them.

${drillCount} DRILLS, in exactly this order, easiest first. Each is one "level" of the quest. Every drill uses ONLY what is being taught plus the known blocks and words.
1. kind "picture": "emoji" = the meaning's emoji. "prompt": "Which one means '<English meaning>'?" (name the English meaning in words). "choices": 4 ${language.name} options, one correct. The wrong ones differ ONLY in the taught form so the difference is visible. "hint": the mnemonic.
2. kind "choose": "prompt" is a short English phrase. "choices": 4 ${language.name} options, one correct. "hint": "".
3. kind "build": "prompt" is an English sentence of 3 words. "answer" is ${buildAnswerFormat}. "hint": word by word, e.g. "${languageExample}".
4. kind "typeHint": "prompt" is a short English sentence. "hint": a useful word or form and its meaning, e.g. "${ruleExample}".
5. kind "typeStrict": "prompt" is a different short English phrase. "hint": "" (no hint).
${scriptDrill}
${englishDrill(translateNumber, 'translate', 'The learner sees this sentence and types its English meaning.')}
${englishDrill(listenNumber, 'listen', 'The learner hears this sentence with no subtitles and types its English meaning. Make this sentence DIFFERENT from the translate drill sentence.')}

RULES FOR ALL DRILLS
- Every drill except "translate" and "listen" MUST include a non-empty "answer" with the correct ${language.name}, including "choose" and "picture" drills (the correct option goes in "answer" as well as in "choices").
- For "translate" and "listen": the target-language sentence goes in "sentence", while "answer" and every entry in "alternatives" are plain English translations only. Both sentences must be short, natural, unambiguous, and different from each other and from the pattern sentence.
- "explanation": one short English sentence showing why the answer is right, built from the rule (e.g. "${constructExample}."). Never refer to what the learner typed or chose, because it is shown whether they were right or wrong.
- ${writingRule(language)}
- ${spacingRule(language)}
- Keep answers short. Use ONLY the new block, known building blocks, and known words above. If a sentence would need a word the learner does not know, write a different sentence that avoids it.
- "alternatives": other correct ${language.name} answers; otherwise []. For "translate" and "listen", list other correct English translations.

VOCAB FOR BONUS GAMES: 5 basic, everyday words that fit this lesson's theme (not the pattern itself). Each needs one clear emoji, so the picture games work. Use the always-allowed basic list where you can.

Return ONLY JSON: {"pattern":{"title":"short English name","target":"the form as a short phrase","english":"its meaning","romanization":"","emoji":"","mnemonic":"","rule":"","explanation":"","examples":[{"target":"","english":""}]},"combines":["known block target text, puzzles only"],"drills":[{"kind":"${drillKinds}","emoji":"","romanization":"","prompt":"","hint":"","choices":[],"answer":"","alternatives":[],"explanation":"","sentence":""}],"vocab":[{"target":"","english":"","romanization":"","emoji":""}]}`;
}

export function lessonRetryPrompt(prompt: string, validationIssue: string): string {
  return `${prompt}\n\nYour previous draft failed validation: ${validationIssue}\nRegenerate the complete lesson. This is a new attempt, not a request to repeat or lightly reword your previous draft. For a repeated-pattern error, choose a DIFFERENT target-language phrase and a DIFFERENT English title from every pattern listed in the history above. Check this carefully before returning. Return every requested drill, each with a different kind, valid non-empty prompts and answers, four choices for each picture/choose drill, and at least two word tiles in the build answer, separated by spaces even when the language does not use spaces between words. Include both the "translate" and "listen" drills with distinct target-language "sentence" values using the taught block or pattern and plain English "answer" translations. Directly correct the reported issue, ensure the requested target-language building block appears in the pattern, and ensure every required drill is valid.`;
}

export const PLACEMENT_QUESTION_COUNT = 12;

// Short mixed test used to estimate a new learner's level before their first route.
export function placementTestPrompt(input: { language: LanguageCode; count?: number }): string {
  const language = languageDefinition(input.language);
  const count = Math.max(6, input.count ?? PLACEMENT_QUESTION_COUNT);
  const choiceCount = Math.ceil(count * 0.6);
  const typeCount = count - choiceCount;
  return `You are writing a short placement test to find an English speaker's ${language.name} level before their course starts. Their level is unknown, so the test must include easy, medium, and harder questions to find their ceiling.
Write exactly ${count} questions in a roughly rising difficulty: ${choiceCount} "choice" questions and ${typeCount} "type" questions.

For each "choice" question:
- "prompt": a short English instruction naming the meaning, for example "Which one means 'thank you'?"
- "choices": 4 ${language.name} options in ${language.characters}, exactly one correct. Wrong options must be plausible but clearly different in meaning.
- "answer": the correct ${language.name} option, repeated exactly as it appears in "choices".
For each "type" question:
- "prompt": a short English instruction asking the learner to write the ${language.name} for a meaning, for example "Write 'I am hungry' in ${language.name}."
- "choices": [].
- "answer": the expected ${language.name} text in ${language.characters}.
- "alternatives": other acceptable correct answers, or [].
Every question also needs "hint" (usually ""), "romanization" (${language.requiresRomanization ? `the ${language.romanization} of the answer` : `optional ${language.romanization}`}) and "emoji" (one emoji for the meaning, optional).

RULES
- Do not reveal the answer inside the prompt.
- Use only ${language.characters} for target text; never another language's script.
- ${spacingRule(language)}
- ${writingRule(language)}
- ${language.courseGuidance}
- Cover a spread: basic words and greetings first, then everyday phrases, then at least two questions that need grammar or a full sentence.

Return ONLY JSON: {"questions":[{"kind":"choice","prompt":"","hint":"","choices":[],"answer":"","alternatives":[],"romanization":"","emoji":""}]}`;
}

// Reads the test answers and returns a level plus a first route sized to it.
export function placementResultPrompt(input: {
  language: LanguageCode;
  items: { kind: string; prompt: string; answer: string; alternatives: string[]; said: string }[];
  blockKinds: string[];
}): string {
  const language = languageDefinition(input.language);
  const { word: languageExample, rule: ruleExample, construct: constructExample } = language.promptExamples;
  return `You are placing an English-speaking learner into a ${language.name} course and designing their first route.
Target language: ${language.name} (${language.nativeName}). Script: ${language.script}. The learner is VISUAL: they remember pictures and silly sound-based associations.
${language.courseGuidance}

Placement test results:
${JSON.stringify(input.items, null, 2)}

Judge each answer by meaning and naturalness, not exact spelling. A blank, off-topic, or English answer is wrong unless the question asked for English. Accept natural alternatives and small spelling or spacing errors.
Choose exactly one level:
- "beginner": little or no usable ${language.name}; recognises a few words at most.
- "elementary": understands common phrases, can build simple sentences with effort, but has clear gaps.
- "intermediate": handles everyday conversation, knows basic grammar, and now needs naturalness and more vocabulary.
Choose the highest level the answers clearly support. Do not overstate it.

Write a warm one-sentence English "summary" of what the test showed and what the first route will focus on.

Then design ONE route of EXACTLY 16 blocks in the order they should be taught, organised into 4 coherent learning units of 4 blocks each. Start at the chosen level: a beginner builds from the essentials, an elementary learner skips what the test showed they know, and an intermediate learner starts with richer natural phrases and gaps. Each unit has a short title, a practical conversation goal, and its ${language.name} forms in the exact teaching order. The route should feel like connected steps toward useful conversations.
Each block is ONE small piece: a pronoun, a common noun or everyday word, a verb or adjective, a particle, or an ending or form. Later blocks should combine with earlier ones.
- kind must be one of: ${input.blockKinds.join(', ')}.
- Each block needs target, english, romanization (${pronunciationRule(language)}), kind, ONE emoji, and a mnemonic (max 14 words) linking sound to meaning.
- CRITICAL: every block's "target" is target-language text, not a translation or English gloss. ${writingRule(language)}
- ${spacingRule(language)}
- Use only the level-appropriate foundation; never repeat what the test shows the learner already knows unless it is needed to build the route.
- A route title and one-sentence summary of what the learner will be able to say.

Return ONLY JSON: {"level":"beginner|elementary|intermediate","summary":"","route":{"title":"","summary":"","units":[{"title":"","goal":"","blocks":["exact target-language block"]}],"blocks":[{"target":"target-language text","english":"English meaning","romanization":"","kind":"","emoji":"","mnemonic":""}]}}`;
}

export function draftRoutesPrompt(input: { language: LanguageCode; profile: string; direction: string; known: string[]; taken: string[]; routes: string[]; blockKinds: string[] }): string {
  const language = languageDefinition(input.language);
  return `You design the next building blocks for a ${language.name} course. The learner is an English speaker who wants useful conversational ${language.name}. They are VISUAL: they remember pictures and silly sound-based associations.
${input.profile}

${input.direction}

Blocks the learner already knows (build on them, do not repeat them): ${JSON.stringify(input.known)}
Blocks already used in the course, do NOT repeat: ${JSON.stringify(input.taken)}
Routes already taken: ${JSON.stringify(input.routes)}

Design 3 routes. Each route has EXACTLY 16 blocks in the order they should be taught. Organize them into 4 coherent learning units of 4 blocks each. Each unit has a short title, a practical conversation goal, and its ${language.name} forms in the exact teaching order. The route should feel like connected steps toward useful conversations, not a random list of grammar and vocabulary. Each block is ONE small piece: a pronoun, a common noun or everyday word, a verb or adjective, a particle, or an ending or form. Start simple within each route, and let later blocks combine with earlier ones.
- kind must be one of: ${input.blockKinds.join(', ')}.
- Each block needs target, english, romanization (${pronunciationRule(language)}), kind, ONE emoji, and a mnemonic (max 14 words) linking sound to meaning.
- CRITICAL: every block's "target" field is the target-language text, not a translation or English gloss. ${writingRule(language)}
- ${spacingRule(language)}
- ${language.courseGuidance}
- Each route gets a short title and a one-sentence summary of what the learner will be able to say.

Return ONLY JSON: {"routes":[{"title":"","summary":"","units":[{"title":"","goal":"","blocks":["exact target-language block"]}],"blocks":[{"target":"target-language text","english":"English meaning","romanization":"","kind":"","emoji":"","mnemonic":""}]}]}`;
}

export function nextPathwaysPrompt(input: {
  language: LanguageCode;
  profile: string;
  request: string;
  knownBlocks: string[];
  savedPhrases: string[];
  recentSessions: { title: string; target: string; result: string; wentWell: string; toFix: string }[];
  taken: string[];
  routes: string[];
  blockKinds: string[];
}): string {
  const language = languageDefinition(input.language);
  const direction = input.request
    ? `The learner wants their next routes to focus on: "${input.request}". Make all three routes serve this request in different ways.`
    : 'Offer three clearly different, useful conversation directions that naturally build on the learner’s completed course.';

  return `You are designing the next course pathways for an English-speaking ${language.name} learner. The learner is visual and remembers pictures and short sound-based associations.
${input.profile}

${direction}

What the learner has learned as course building blocks: ${JSON.stringify(input.knownBlocks)}
Other phrases the learner has saved or used: ${JSON.stringify(input.savedPhrases)}
Recent lesson results and tutor feedback: ${JSON.stringify(input.recentSessions)}
Previous routes in this course: ${JSON.stringify(input.routes)}
Do NOT teach any building block already used in this course: ${JSON.stringify(input.taken)}

Use the learner's stated level together with their recent lesson results and feedback to judge their current ability. If results show struggle, make the route a supportive next step with useful review connections; if results are consistently strong, offer a natural increase in conversational range and complexity. Do not mistake a high XP total or a single strong result for advanced proficiency. Build on known blocks and saved phrases, but every block in the new routes must be new to this course.

Design EXACTLY THREE distinct alternative pathways. Each pathway must have:
- A concise theme and one emoji for the theme.
- A short title and one-sentence summary of what the learner will be able to do.
- EXACTLY 16 small building blocks in a useful teaching order, arranged in exactly 4 coherent units of 4 blocks each. Later blocks should combine naturally with earlier ones.
- Each unit needs a short title, one practical conversation goal, one emoji, and exactly 4 target-language block strings in teaching order.
- Each block must be one small piece: a pronoun, common noun or everyday word, verb or adjective, particle, ending, or form. Do not make blocks full sentences.
- Each block needs target, English meaning, romanization, kind, one emoji, and a short sound-based mnemonic (max 14 words).
- Give exactly three COMPACT LESSON PREVIEWS per pathway: one early, one middle, and one later lesson. Each preview needs blockTarget (an exact block target from this pathway), a short English title, a short natural target-language pattern in the target script, its plain English meaning, a one-line practical goal, and one emoji. These are previews only, not full lessons or drills. Make the three previews show how the route's conversational range grows.
- kind must be one of: ${input.blockKinds.join(', ')}.
- ${writingRule(language)}
- ${spacingRule(language)}
- ${pronunciationRule(language)}
- ${language.courseGuidance}
- Do not repeat any target-language building block from the used-course list, even if its meaning would fit the theme.

Return ONLY JSON: {"pathways":[{"theme":"","emoji":"","title":"","summary":"","units":[{"emoji":"","title":"","goal":"","blocks":["exact target-language block"]}],"blocks":[{"target":"target-language text","english":"English meaning","romanization":"","kind":"","emoji":"","mnemonic":""}],"examples":[{"blockTarget":"exact block target","title":"short English lesson title","target":"short target-language pattern","english":"plain English meaning","goal":"one-line practical goal","emoji":"one emoji"}]}]}`;
}

export function nextPathwaysRetryPrompt(prompt: string, validationIssue: string): string {
  return `${prompt}

Your previous pathway response did not pass validation: ${validationIssue}
Regenerate the complete response from scratch. Return exactly three pathway options. For EACH option, include exactly 16 distinct new target-language blocks, exactly 4 units with exactly 4 block targets in each unit, and exactly 3 compact lesson previews tied to distinct exact block targets in that pathway. Every unit target must match one of that option's block targets exactly, with each of the 16 targets assigned once and only once. Do not omit blocks, units, or previews. Return the complete JSON object in the requested shape.`;
}

export function suggestionsPrompt(input: { language: LanguageCode; known: string[]; upcoming: string[]; taken: string[] }): string {
  const language = languageDefinition(input.language);
  return `Suggest three optional ${language.name} lessons for a beginner who has learned these building blocks: ${JSON.stringify(input.known)}.
Upcoming course blocks are: ${JSON.stringify(input.upcoming)}.
Suggest useful, small building-block lessons that combine known blocks with upcoming blocks. They must be different from all course blocks: ${JSON.stringify(input.taken)}. Do not replace the course order. Each suggestion is one block and should be useful in a sentence.
- ${writingRule(language)}
- Each block needs target, english, romanization (${language.romanization}), kind, ONE emoji, and a mnemonic.
Return ONLY JSON: {"blocks":[{"target":"","english":"","romanization":"","kind":"word|stem|verb|particle|form|noun|pronoun","emoji":"","mnemonic":""}]}`;
}

export function replaceBlocksPrompt(input: {
  language: LanguageCode; profile: string; old: Block; want: string; stage: { title: string; summary: string }; blockKinds: string[]; taken: string[];
}): string {
  const language = languageDefinition(input.language);
  return `You are editing one building block in a ${language.name} course for an English-speaking learner who wants useful conversation. They are VISUAL: they remember pictures and sound-based associations.
${input.profile}

The learner does not want to learn this block: "${input.old.target}" (${input.old.english}, ${input.old.kind}).
They want this instead: "${input.want}"

Write the replacement blocks for the route "${input.stage.title}" (${input.stage.summary}). Each must be a single small piece, for example a word, a particle, an ending or a form. Usually this is one block. If the request needs more than one piece, write each piece as its own block. The learner's request may be in English or ${language.name}; understand the requested meaning, then write every block in ${language.name}.
- kind must be one of: ${input.blockKinds.join(', ')}.
- Include target, english, ${language.romanization}, kind, ONE emoji, and a mnemonic (max 14 words) linking how the ${language.name} sounds to its meaning.
- The learner may give ${language.name}, English, or both. Fill in whichever is missing and choose the most useful natural form.
- ${writingRule(language)}
- ${spacingRule(language)}
- ${language.courseGuidance}
- These pieces are already in the course, learned or planned. Do not write any of them: ${JSON.stringify(input.taken)}

Return ONLY JSON: {"blocks":[{"target":"","english":"","romanization":"","kind":"","emoji":"","mnemonic":""}]}`;
}

export function addBlocksPrompt(input: {
  language: LanguageCode; profile: string; stage: { title: string; summary: string }; want: string; blockKinds: string[]; taken: string[];
}): string {
  const language = languageDefinition(input.language);
  return `You are adding building blocks to a ${language.name} course for an English-speaking learner who wants useful conversation. They are VISUAL: they remember pictures and sound-based associations.
${input.profile}

The learner wants to add this to the route "${input.stage.title}" (${input.stage.summary}): "${input.want}"
Write the blocks needed for that request. Each must be a single small piece, for example a word, a particle, an ending or a form. Usually this is one or two blocks. The request may be in English or ${language.name}; understand its meaning, then write every returned block in ${language.name}.
- The learner may give ${language.name}, English, or both. Fill in whichever is missing and choose the natural form matching the requested meaning.
- kind must be one of: ${input.blockKinds.join(', ')}.
- Include target, english, ${language.romanization}, kind, ONE emoji, and a mnemonic (max 14 words) linking sound to meaning.
- ${writingRule(language)}
- ${spacingRule(language)}
- ${language.courseGuidance}
- These pieces are already in the course. Do not write any of them: ${JSON.stringify(input.taken)}

Return ONLY JSON: {"blocks":[{"target":"","english":"","romanization":"","kind":"","emoji":"","mnemonic":""}]}`;
}
