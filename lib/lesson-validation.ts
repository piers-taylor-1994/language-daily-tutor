import { hasTargetScript, languageDefinition, languageWritingPrompt, type LanguageCode } from './languages';
import { list, phrase, str } from './validate';
import type { Block, Drill, DrillKind, Lesson, LessonMode, Piece, Progress, Vocab } from './types';

const KIND_ORDER: DrillKind[] = ['picture', 'choose', 'build', 'typeHint', 'typeStrict', 'script', 'translate', 'listen'];

function usesOnlyKnown(text: string, allowed: string[], language: LanguageCode): boolean {
  if (languageDefinition(language).tokenValidation !== 'prefix') return true;
  return text.split(/\s+/).filter(Boolean).every((token) => allowed.some((root) => token.startsWith(root)));
}

const KOREAN_PARTICLE_FORMS: Record<string, string[]> = {
  '를': ['를', '을'],
  '을': ['을', '를'],
  '는': ['는', '은'],
  '은': ['은', '는'],
  '랑': ['랑', '이랑'],
  '이랑': ['이랑', '랑'],
  '와': ['와', '과'],
  '과': ['과', '와'],
};

export function blockRoots(block: Block | undefined, language: LanguageCode): string[] {
  if (!block) return [];
  const root = block.target.replace(/~/g, '').split(/\s+/).find(Boolean);
  if (!root) return [];
  const forms = new Set(root.split('/').filter(Boolean));
  if (language === 'ko' && block.kind === 'particle') {
    for (const form of [...forms]) {
      for (const variant of KOREAN_PARTICLE_FORMS[form] ?? []) forms.add(variant);
    }
  }
  return [...forms];
}

export function allowedLessonWords(block: Block | undefined, progress: Progress): string[] {
  return [...blockRoots(block, progress.settings.targetLanguage), ...progress.pieces.map((piece) => piece.target), ...progress.deck.map((card) => card.target)]
    .flatMap((word) => word.replace(/~/g, '').split(/\s+/))
    .flatMap((token) => token.endsWith('요') && token.length > 1 ? [token, token.slice(0, -1)] : [token])
    .filter(Boolean);
}

export function validateLesson(
  raw: any,
  mode: LessonMode,
  block: Block | undefined,
  known: Piece[],
  allowed: string[],
  previous: Progress,
  review = false,
  requireCompleteDrills = false,
): Lesson {
  const language = previous.settings.targetLanguage;
  const definition = languageDefinition(language);
  const latinScript = definition.script.toLowerCase().includes('latin');
  const p = raw?.pattern ?? {};

  const pattern = {
    ...phrase(p),
    title: str(p.title),
    rule: str(p.rule),
    explanation: str(p.explanation),
    examples: list(p.examples).map(phrase).filter((example) => example.target && usesOnlyKnown(example.target, allowed, language)).slice(0, 3),
  };
  const repeated = !review && previous.sessions.some((session) =>
    (session.targetLanguage ?? language) === language
    && (session.patternTitle === pattern.title || (session.patternTarget && session.patternTarget === pattern.target)),
  );
  const roots = blockRoots(block, language);
  const teachesBlock = mode === 'puzzle' || roots.length === 0 || roots.some((root) => pattern.target.includes(root));
  if (!pattern.title || !pattern.target) throw new Error('Lesson validation failed: the pattern title and target-language phrase must both be present.');
  if (repeated) throw new Error('Lesson validation failed: choose a genuinely new pattern that has not appeared in the learner’s lesson history.');
  if (!teachesBlock) throw new Error(`Lesson validation failed: the pattern must include the requested new building block “${block?.target}”.`);
  if (!usesOnlyKnown(pattern.target, allowed, language)) throw new Error('Lesson validation failed: use only the requested block and known vocabulary in the pattern.');

  const sentenceMarkers = mode === 'puzzle'
    ? [...pattern.target.replace(/~/g, '').split(/\s+/), ...list(raw?.combines).map(str)].filter(Boolean)
    : roots;
  const sentenceUsesTarget = (sentence: string) => sentenceMarkers.length === 0 || sentenceMarkers.some((marker) => sentence.includes(marker));

  const seen = new Set<DrillKind>();
  const drills: Drill[] = list(raw?.drills)
    .map((drill: any): Drill | null => {
      const kind = (drill?.kind === 'hangul' ? 'script' : drill?.kind) as DrillKind;
      const answer = str(drill?.answer);
      if (!KIND_ORDER.includes(kind) || !answer || seen.has(kind)) return null;
      const sentence = str(drill?.sentence);
      const englishAnswer = kind === 'translate' || kind === 'listen';
      if (englishAnswer) {
        if (!sentence || sentence === answer) return null;
        if (!usesOnlyKnown(sentence, allowed, language) || !sentenceUsesTarget(sentence)) return null;
        if (!latinScript && (!hasTargetScript(sentence, language) || hasTargetScript(answer, language))) return null;
        const plainEnglish = (text: string) => latinScript || !hasTargetScript(text, language);
        seen.add(kind);
        const prompt = str(drill?.prompt) || (kind === 'translate' ? 'Translate the sentence into English.' : 'Listen and type the English meaning.');
        return {
          kind,
          emoji: str(drill?.emoji),
          romanization: str(drill?.romanization),
          prompt,
          hint: str(drill?.hint),
          choices: [],
          answer,
          alternatives: list(drill?.alternatives).map(str).filter((option) => option && option !== answer && plainEnglish(option)),
          explanation: str(drill?.explanation),
          sentence,
        };
      }
      if (!usesOnlyKnown(answer, allowed, language)) return null;
      const needsChoices = kind === 'picture' || kind === 'choose';
      const choices = needsChoices
        ? [answer, ...list(drill?.choices).map(str).filter((choice) => choice && choice !== answer && usesOnlyKnown(choice, allowed, language)).slice(0, 3)]
        : [];
      if (needsChoices && choices.length < 2) return null;
      if (kind === 'build' && answer.split(/\s+/).filter(Boolean).length < 2) return null;
      seen.add(kind);
      const prompt = str(drill?.prompt) || (kind === 'script' ? languageWritingPrompt(language) : '');
      return {
        kind,
        emoji: str(drill?.emoji),
        romanization: str(drill?.romanization),
        prompt,
        hint: str(drill?.hint),
        choices,
        answer,
        alternatives: list(drill?.alternatives).map(str).filter(Boolean),
        explanation: str(drill?.explanation),
      };
    })
    .filter((drill): drill is Drill => drill !== null && drill.prompt !== '')
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));

  if (drills.length < 4) throw new Error(`Lesson validation failed: at least four valid, distinct drills are required; only ${drills.length} passed validation.`);
  if (!drills.some((drill) => drill.kind === 'translate') || !drills.some((drill) => drill.kind === 'listen')) {
    throw new Error('Lesson validation failed: include both a "translate" drill and a "listen" drill with target-language sentences and English answers.');
  }
  if (requireCompleteDrills) {
    const required = definition.requiresRomanization ? KIND_ORDER : KIND_ORDER.filter((kind) => kind !== 'script');
    const missing = required.filter((kind) => !seen.has(kind));
    if (missing.length || drills.length !== required.length) {
      throw new Error(`Lesson validation failed: include every required drill exactly once (${required.join(', ')}); missing ${missing.join(', ') || 'a required drill'}.`);
    }
    if (pattern.examples.length < 2) throw new Error('Lesson validation failed: include at least two target-language examples for the pattern.');
  }

  const seenWords = new Set<string>();
  const vocab: Vocab[] = list(raw?.vocab)
    .map((item: any): Vocab => ({
      target: str(item?.target) || str(item?.korean) || str(item?.chinese),
      english: str(item?.english),
      romanization: str(item?.romanization),
      emoji: str(item?.emoji),
    }))
    .filter((item) => item.target && item.english && item.emoji && !seenWords.has(item.target) && seenWords.add(item.target))
    .slice(0, 5);

  const knownTargets = new Set(known.map((item) => item.target));
  const combines = mode === 'puzzle' ? list(raw?.combines).map(str).filter((item) => knownTargets.has(item)) : [];
  return { mode, block: mode === 'intro' ? block : undefined, combines, pattern, drills, vocab };
}
