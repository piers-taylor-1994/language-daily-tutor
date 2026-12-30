# Language-Agnostic App Plan

## Goal

Make the app language-agnostic so adding a language means adding mapping/config data, not editing screens, API routes, prompts, speech code, or data models.

Two examples of the target outcome:

- Any component that needs a language name, locale, script label, or greeting reads it from the mapping instead of branching on `ko`/`zh`.
- A new language such as French or Spanish can be enabled by adding mapping metadata and starter content, with no hardcoded language checks elsewhere.

## Foundation Already In Place

- `lib/language-mapping.json` contains 20 languages with:
  - code, name, native name, locale
  - script and character description
  - script regex (`characterPattern`)
  - romanization label
  - starter level and greeting
- `lib/languages.ts` exposes:
  - `LanguageCode`
  - `isLanguageCode`, `resolveLanguage`
  - `languageDefinition`, `languageName`, `languageLocale`, `languageGreeting`
  - `scriptPattern`, `hasTargetScript`
- `lib/language-store.ts` reads and writes `data/language.json`.
- First-run setup writes the selected language to `data/language.json`.
- `readProgress` uses `data/language.json` as a fallback when progress has no language.
- The header greeting is mapping-driven.
- `npm run typecheck` and `npm run build` pass.


## Implementation Status

Status: implemented on 2026-12-06 on the current branch. Changes are not committed.

### Completed phases

- **Phase 1 — Language state and types:** `TargetLanguage` aliases `LanguageCode`; hardcoded `'ko' | 'zh'` types were replaced in speech, scenarios, curriculum, prompts, and components. `targetLanguage()` resolves any mapped code. The localStorage key is now `language-daily-tutor-language`, with a one-time read of `korean-daily-tutor-language`. Settings/setup validation uses the mapping `enabled` flag.
- **Phase 2 — Setup:** `components/Setup.tsx` renders enabled languages from the mapping and shows native name, script, characters, and starter level. Setup writes `data/language.json` and reloads that language's curriculum. The hardcoded setup API error was removed.
- **Phase 3 — Progress and migration:** progress, deck cards, pieces, sessions, XP, and streaks are stored per language under `data/languages/<code>/progress.json`. Legacy `data/progress.json` is migrated with a backup. `addCards`, `addPiece`, `editCard`, `finishSession`, and `recordReview` operate on the selected language only.
- **Phase 4 — Curriculum storage:** curriculum lives at `data/languages/<code>/curriculum.json`. The Mandarin TypeScript starter was replaced by `content/starters/zh.json`; `content/starters/fr.json` and `content/starters/es.json` were added. Korean still seeds from `content/curriculum.json`. All curriculum API actions use the active language.
- **Phase 5 — AI prompts:** Korean/Mandarin prompt branches were removed. Prompts use mapping data for names, scripts, romanization, speech register, spelling guidance, spacing, and examples. Prompt JSON contracts use `target`, while legacy `korean`/`chinese` response reads remain.
- **Phase 6 — Drills and UI:** `hangul` is now `script`; legacy `hangul` values are normalized. Writing prompts, placeholders, tile joining, and normalization come from mapping behavior. Components and CSS use `target`/`target-text`/`target-big`. RTL direction is applied from the mapping.
- **Phase 7 — Speech:** browser recognition and synthesis use the mapping locale. `/api/speech` validates any mapped language, uses mapping speech guidance, and returns language-specific errors.
- **Phase 8 — Scenarios:** Seoul/Korean-specific defaults were removed; `scenarioFor` builds from the lesson's pattern and English goal.
- **Phase 9 — Branding and docs:** package name is `language-daily-tutor`; README, API docs, layout title, and comments were updated. Hardcoded user-facing language names were removed.

### Additional fixes made during implementation

- Only `data/` is treated as legacy input. `data_kr/`, `data_ch/`, and other `data_*` folders are deliberately ignored so archived folders cannot be migrated accidentally.
- If `data/language.json` is missing, `lib/progress.ts` infers the active language from `data/languages/*/progress.json` (preferring progress, then `setupComplete`, then latest activity, then file mtime), falling back to legacy `data/progress.json`. It recreates `data/language.json` automatically.
- With no data at all, the app defaults to Korean in memory, does not write `data/language.json`, and shows Setup.
- Startup now requests `/api/curriculum` only after `progress.setupComplete`, so choosing a language is what creates that language's curriculum/progress files.

### Verification

- `npm run typecheck` passes.
- `npm run build` passes.
- Runtime migration checks preserved Korean data: 70 deck cards, 15 pieces, 18 sessions, 3052 XP.
- Runtime migration checks preserved Mandarin data: 3 deck cards, 1 piece, 1 session, 104 XP.
- Smoke-tested curriculum bootstrap for Korean, Mandarin, and Spanish.
- Missing-`language.json` recovery tested for canonical Spanish progress and legacy Mandarin progress.
- Browser TTS voice quality and microphone behavior were not manually verified for every enabled language; the mapping/locale wiring is in place.

### Post-plan additions (2026-12-14)

- New language profiles now run a placement test after setup. `components/PlacementPhase.tsx` calls `/api/placement` to generate a mixed multiple-choice/typing test, judge the answers, estimate a level, and write a tailored first route. `Progress.placementComplete` gates the flow; progress files that predate the flag default to complete, so existing learners skip it.
- Lesson drill count is language-driven: eight drills including `script` when the mapping sets `requiresRomanization: true`, and seven (no `script`) for Latin-script languages such as Spanish and French. The last two drills are `translate` and `listen`, which show or play a target-language sentence and ask the learner to type its English meaning. The lesson HUD labels stages from the actual drill kinds rather than a fixed order.

### Post-plan additions (2026-12-18)

- Word/phrase-set practice is language-agnostic: `lib/practice.ts` builds deterministic drills from selected known items using the mapping for script, romanization, and word spacing, and `components/SetPracticePhase.tsx` reuses the shared `DrillView` and `lib/check.ts`. Primary entry is ticking learned phrases in `components/PathPanel.tsx` (1–6 items); **My library → Practice set** remains secondary. No XP, deck/path, or session writes.

## Original Limitations (resolved)

All items below were addressed by the implementation above and are kept for context.

- `TargetLanguage` is still `'ko' | 'zh'` in `lib/types.ts`.
- Setup only offers Korean and Mandarin.
- `targetLanguage()` intentionally narrows unknown codes back to `ko`.
- `data/language.json` is a fallback, not the single source of truth.
- Progress, deck cards, and learned pieces are not partitioned by language.
- Curriculum storage special-cases `zh` and ships a hardcoded Mandarin starter.
- AI prompts contain many `=== 'ko'` / `=== 'zh'` branches and Korean/Mandarin-specific examples.
- Speech routes and helpers map only `ko` and `zh`.
- Scenarios mention Seoul and Korean-specific social context.
- Most data fields are still named `korean`, and one roleplay field is named `chinese`.
- UI copy and labels contain hardcoded “Korean”, “Chinese”, “Hangul”, “pinyin”, and “Mandarin”.
- localStorage uses the key `korean-daily-tutor-language`.
- README, package name, and some comments still describe the app as Korean-only.

## Design Decisions

1. **One canonical language source**
   - `data/language.json` should hold the active language.
   - Progress should either reference that language or live in per-language progress files.
   - Remove the duplicate localStorage/progress language state, or keep localStorage only as a fast client cache synchronized from the server.

2. **Per-language progress**
   - Recommended: `data/languages/<code>/progress.json` and `data/languages/<code>/curriculum.json`.
   - This prevents Korean cards, Chinese characters, and future French cards from mixing.
   - Alternative: keep one progress file but add `language` to every deck card, piece, and session and filter everywhere.

3. **Neutral field names**
   - Rename target-language text fields from `korean` to `target`.
   - Rename `patternKorean` to `patternTarget`.
   - Rename roleplay/feedback `korean` and legacy `chinese` fields to `target`.
   - Keep a read-time migration path for existing JSON.

4. **Mapping owns language behavior**
   - Add optional behavior fields to `lib/language-mapping.json`:
     - `direction: "ltr" | "rtl"`
     - `wordSpacing: "space" | "none"` (spaces between words or not)
     - `requiresRomanization: boolean`
     - `enabled: boolean` (rollout control)
     - `speechStyle` / TTS guidance
     - `spellingGuidance` for answer checking
     - `promptExamples` for lesson/curriculum prompts
   - Keep language-specific exceptions in config, not in branching code.

## Implementation Phases

### Phase 1: Language State And Types

- Change `TargetLanguage` in `lib/types.ts` to an alias of `LanguageCode`.
- Replace every hardcoded `'ko' | 'zh'` type with `LanguageCode`:
  - `lib/speech.ts`
  - `lib/scenarios.ts`
  - `lib/curriculum-file.ts`
  - `lib/ai-prompts.ts`
  - `components/Speak.tsx`
  - `components/LessonPhase.tsx`
  - `components/Games.tsx`
  - `components/RoleplayPhase.tsx`
  - `lib/use-target-language.ts`
- Update `targetLanguage()` so it resolves any mapped code and only falls back when truly unknown.
- Make `resolveLanguage` the only place that performs fallback.
- Rename the localStorage key to `language-daily-tutor-language` and read the old key once for migration.
- Update all settings validation to use `isLanguageCode` plus the mapping’s `enabled` flag.

### Phase 2: Setup Screen

- Replace the two hardcoded radio options in `components/Setup.tsx` with mapping-driven options.
- Show each language’s native name, script, characters, and starter level from the mapping.
- Filter by `enabled` while languages are being rolled out.
- Store one language only: write `data/language.json` on setup and use that value everywhere.
- Remove the hardcoded “Choose Korean or Mandarin Chinese” API error in `app/api/progress/route.ts`.
- After setup, reload progress and curriculum for the selected language.

### Phase 3: Progress And Data Migration

- Add `language` to deck cards, pieces, and session records if a single progress file is kept.
- Prefer per-language progress files:
  - Read old `data/progress.json`.
  - Determine its language from `settings.targetLanguage`.
  - Move it into `data/languages/<code>/progress.json`.
  - Keep a backup such as `data/progress.backup-before-language-split.json`.
- Update `lib/progress.ts` paths and functions to accept a language.
- Ensure streak, XP, deck, pieces, and session history do not leak between languages.
- Update `addCards`, `addPiece`, `editCard`, `finishSession`, and `recordReview` for the selected language.

### Phase 4: Curriculum Storage

- Remove the `zh`-only path in `lib/curriculum-file.ts`.
- Replace `curriculumPath(language)` with a generic per-language path.
- Move `MANDARIN_STARTER` out of TypeScript and into JSON, or generate starter routes through the curriculum API.
- Add starter curriculum data for every enabled language, or define a deterministic bootstrap flow when a language has no curriculum yet.
- Stop filtering a Korean seed file by target script for non-Korean languages.
- Update `readStages` and `writeStages` to use the generic path and mapping-based script validation.
- Update `app/api/curriculum/route.ts` so all actions use the selected language’s curriculum only.

### Phase 5: AI Prompts

- Remove every `settings.targetLanguage === 'ko'` / `'zh'` branch in `lib/ai-prompts.ts`.
- Replace hardcoded Korean/Mandarin examples with mapping-driven examples.
- Update:
  - `learnerProfile`
  - `checkAnswerPrompt`
  - `fixCardPrompt`
  - `roleplayPrompt`
  - `lessonPrompt`
  - `lessonRetryPrompt`
  - `draftRoutesPrompt`
  - `suggestionsPrompt`
  - `replaceBlocksPrompt`
  - `addBlocksPrompt`
- Use mapping fields for:
  - language name and native name
  - script and character description
  - romanization label
  - speech/politeness conventions
  - spelling and punctuation guidance
  - word-spacing rules
  - example phrases
- Rename JSON output keys in prompts from `korean`/`chinese` to `target`.
- Update validation in:
  - `app/api/lesson/route.ts`
  - `app/api/roleplay/route.ts`
  - `app/api/check-answer/route.ts`
  - `app/api/fix-card/route.ts`
  - `app/api/summary/route.ts`
  - `app/api/curriculum/route.ts`
  - `app/api/help/route.ts`
- Keep legacy response parsing temporarily so old prompts or cached data do not break.

### Phase 6: Drill And UI Generalization

- Rename the `hangul` drill kind to `script` or `writeScript`.
- Update lesson validation and rendering for the new kind.
- Replace hardcoded “Write in Hangul”, “Write in Chinese characters”, and placeholders with mapping-driven copy.
- Drive tile joining from `wordSpacing`:
  - no spaces for Chinese/Japanese-style answers
  - spaces for Latin/Cyrillic/etc.
- Replace `normalizeKorean` in `lib/normalize.ts` with a language-aware normalizer:
  - whitespace handling
  - punctuation handling
  - accent/case rules
  - optional equivalents
- Update `components/ReviewPhase.tsx`, `Library.tsx`, `LessonPhase.tsx`, `Games.tsx`, `RoleplayPhase.tsx`, and `SummaryPhase.tsx`.
- Replace hardcoded “Korean”/“Chinese” labels and CSS class names such as `korean` with neutral names such as `target-text`.
- Add `dir` handling for RTL languages if Arabic or Hebrew are enabled.
- Add per-script font stacks where needed.

### Phase 7: Speech

- Update `lib/speech.ts` to use `languageLocale` instead of `ko-KR` / `zh-CN` branches.
- Update `app/api/speech/route.ts` to:
  - validate the language with `isLanguageCode`
  - generate TTS instructions from mapping data
  - return language-specific errors from the mapping
- Update browser voice matching to match the locale prefix from the mapping.
- Update `components/Speak.tsx` titles and labels to use `languageName`.
- Verify speech input/output for every enabled language and document known browser gaps.

### Phase 8: Scenarios And Cultural Content

- Replace the Seoul-specific scenarios in `lib/scenarios.ts`.
- Move scenarios into per-language config or a shared generic pool plus language-specific overrides.
- Update `scenarioFor` so character/setting are not Korean-specific by default.
- Review examples, mnemonics, and roleplay settings for cultural assumptions.

### Phase 9: Branding, Docs, And Cleanup

- Update README title, description, setup instructions, and examples.
- Rename `package.json` from `korean-daily-tutor` if the product name is changing.
- Update `API_ENDPOINTS.md` for neutral field names and language selection.
- Update comments in `lib/curriculum-file.ts`, `lib/progress.ts`, `lib/path.ts`, and components.
- Audit for remaining hardcoded strings:
  - `Korean`, `korean`
  - `Chinese`, `Mandarin`, `chinese`, `pinyin`
  - `Hangul`, `hangul`
  - `Seoul`
  - `ko`, `zh`
- Keep only mapping data and migration code allowed to mention specific languages.

## Suggested Order

1. Phase 1: types and language state.
2. Phase 3: per-language progress and migration.
3. Phase 4: generic curriculum storage.
4. Phase 2: mapping-driven Setup and enabling more languages.
5. Phase 6: UI and drill generalization.
6. Phase 5: prompt generalization.
7. Phase 7: speech.
8. Phase 8: scenarios.
9. Phase 9: branding, docs, and final audit.

This order keeps existing Korean and Mandarin users working while the shared foundation becomes language-agnostic.

## Acceptance Criteria

- [x] Adding a new language requires only a mapping entry, enabling it, starter curriculum or a valid bootstrap path, and optional speech/scenario overrides.
- [x] No component or API route branches on a specific language code. Legacy drill names (`hangul`) and legacy JSON fields are read only for migration.
- [x] No user-facing copy hardcodes Korean, Chinese, Hangul, pinyin, or Mandarin.
- [x] Existing Korean and Mandarin progress migrates without data loss.
- [x] Switching languages does not mix decks, pieces, sessions, or XP.
- [x] Every enabled language has its own curriculum and progress path.
- [x] Speech input/output uses the mapping locale.
- [x] Final `npm run typecheck` and `npm run build` pass.
- [x] Smoke-tested Korean (Hangul, spaced), Mandarin (Hanzi, unspaced), and Spanish (accented Latin, spaced).
- [ ] A Cyrillic, Arabic, or Devanagari language has not been smoke-tested because none are enabled yet; test before enabling one.

## Risks

- Renaming `korean` fields touches most data and prompt code; migrate in one deliberate step with backward-compatible reads.
- Per-language progress is cleaner but requires a migration; adding a `language` field is smaller but easier to leak.
- Latin-script languages are harder to distinguish from English with regex-only validation; use sentence/context checks and AI answer judging.
- RTL support is more than a flag; test layout, cursor behavior, and mixed-direction text before enabling Arabic or Hebrew.
- TTS quality and voice availability vary by language and browser; document fallbacks.
