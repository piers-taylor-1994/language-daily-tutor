# Language Daily Tutor — Project Context

Reference for future agents. Verified against the code on 2026-12-30. The workspace is a git repository.

## What it is

A local, single-user Next.js web app for short daily language practice. It is language-agnostic: the learner picks an enabled language during setup, and adding another language means adding mapping metadata and starter content, not editing screens or API routes. The learner is an English speaker, and the app is visual and gamified: emojis, sound-based mnemonics, XP, levels, combos, streaks, sound effects, and bonus games. `lib/language-mapping.json` currently enables Korean, Mandarin Chinese, French, and Spanish.

## Stack and configuration

- Next.js 15 App Router, React 19, TypeScript 5, plain CSS in `app/globals.css`.
- OpenAI SDK v5. GPT-5.4 (`MODEL` and `ROLEPLAY_MODEL`) handles general requests and pathway previews. GPT-6.2 Sol (`COURSE_MODEL`) is used only by `/api/lesson-set` to prepare a complete lesson set after first-run placement or after a learner chooses a pathway offered at route completion. Sol calls use medium reasoning and high on validation retry.
- `OPENAI_API_KEY` is server-only in `.env.local`. Never expose or print it.
- JSON-file persistence; no database. The active language lives in `data/language.json`. Progress, curriculum, and prepared lesson sets live per language under `data/languages/<code>/progress.json`, `curriculum.json`, and `lesson-sets.json`.
- Seed content: `content/curriculum.json` is the Korean starter; `content/starters/<code>.json` supplies other languages. Curriculum files are editable and may be rewritten by the app.
- Commands: `npm run dev`, `npm run build`, `npm run start`, `npm run typecheck`. `npm run dev` runs `git pull` before `next dev` so learners launch on the latest code. No test framework or linter is configured.

## First run and placement

- `components/Setup.tsx` lists enabled languages from the mapping. Starting setup writes the choice to `data/language.json` and marks progress `setupComplete: true, placementComplete: false`.
- A language with no data then shows `components/PlacementPhase.tsx`. It calls `POST /api/placement` with `action: "start"` to generate a short mixed multiple-choice/typing test, then `action: "assess"` with the answers.
- GPT-5.4 assessment judges the answers, chooses `beginner` / `elementary` / `intermediate`, and designs a tailored first route (16 blocks in 4 units). The route is written to that language's curriculum, `settings.level` is saved, and `placementComplete` becomes true. When the learner presses **Start learning**, the UI calls `/api/lesson-set`; GPT-6.2 Sol prepares and saves all route lessons before the app enters Home.
- Older progress files without `placementComplete` default to complete, so existing learners skip placement. A returning user who adds a new language does get placement for that language.
- Page order is Setup → Placement → Home. Placement questions and prompts are built in `lib/ai-prompts.ts` (`placementTestPrompt`, `placementResultPrompt`).

## Session flow (`app/page.tsx`)

Normal flow is Home → Warm-up/review (skipped if no cards are due) → Lesson → Roleplay → Summary. When every block in every active route is learned, Home offers **Choose next pathway** instead of starting another puzzle session directly; the pathway screen keeps review and puzzle practice available.

- **Review** (`components/ReviewPhase.tsx`): due Leitner cards.
- **Lesson** (`components/LessonPhase.tsx`): `/api/lesson` first returns the prepared lesson for a new intro block when the active route has a valid saved lesson set; legacy/ad-hoc routes, puzzle lessons, and repeat lessons continue to generate on demand with GPT-5.4. A course-preparation call uses GPT-6.2 Sol once per block as one bulk authoring flow; it saves each validated lesson so retries resume rather than regenerate completed lessons. Intro lessons teach one path block; puzzle lessons combine known blocks. Drill kinds are `picture`, `choose`, `build`, `typeHint`, `typeStrict`, `script` (when applicable), `translate`, and `listen`. Lessons have eight drills when the language requires romanization (for example Korean or Mandarin), and seven drills (no `script`) for Latin-script languages such as Spanish or French, where a romanization-to-script drill is confusing. Korean particle lessons accept the consonant/vowel allomorph forms (for example 을/를, 은/는, 이랑/랑) when validating the pattern and sentences. The final `translate` drill shows a short target-language sentence using the lesson’s new block/pattern and asks for its English typing; the final `listen` drill plays a different sentence through browser speech synthesis with no visible subtitles, an unlimited Play again button, and a Show subtitles toggle revealing the target sentence only. Both new drills keep the sentence in `Drill.sentence` and store English translations in `answer`/`alternatives`. Bonus games follow when enough vocabulary is available. The lesson HUD labels each stage from the actual drill kinds, not a fixed index.
- **Roleplay** (`components/RoleplayPhase.tsx`): `/api/roleplay` returns the tutor reply and optional judgement of the learner’s response, including a validated `mood` (`happy`, `sad`, `angry`, `confused`, or `neutral`). Natural, understandable answers are accepted as `ok`. Target text is kept in the language’s script: for non-Latin languages, pinyin/romanization/English annotations are stripped from `reply.target` and `feedback.target`, `reply.english` must be a plain English translation without target text, and invalid replies are retried once with a corrective prompt. The roleplay prompt treats the practiced pattern as optional vocabulary, requires following the learner’s latest message and topic, and forbids repeating or paraphrasing earlier tutor lines/questions. Teacher `english` values from the chat history are included in the model transcript, prior questions are listed explicitly, and `/api/roleplay` retries once if the reply repeats or near-repeats an earlier tutor line (accepting the retry if it still repeats). Tutor replies show a small `components/RoleplaySprite.tsx` pixel sprite using optional language-mapped `spriteHatArt` and the reply’s mood expression; the opening turn uses `neutral`. The sprite is vertically centered beside the reply, and its mouth and idle motion follow browser speech playback for both autoplay and manually replayed replies; reduced-motion preference disables animation. Learner turns are mirrored on the right with `components/LearnerSprite.tsx`, using the shared appearance resolved for the active language and level. Roleplay reads two independent per-language preferences: `tutorSpeechEnabled` (**Read replies aloud**, in Settings → Voice) and `learnerSpeechEnabled` (**Speak my replies**, in Settings → Sprite). Neither toggle appears in roleplay. On Send, the learner turn appears immediately and the exact trimmed text starts speaking synchronously through the learner voice/rate while `/api/roleplay` runs in parallel. The fetched tutor reply and feedback stay hidden until learner speech ends plus a 1000 ms pause (or a 300 ms fallback pause if learner speech did not start), then appear together; if tutor autoplay is on, tutor speech begins when the reply appears. A single playback token/coordinator cancels previous speech so manual replays and rapid sends cannot overlap or trigger stale playback, while reveal timers are cleaned up on unmount. Learner and tutor bubbles each have a replay button. A failed request still restores the learner message to the input, removes the optimistic turn, and cancels the failed turn’s speech without auto-speaking a rolled-back turn.
- **Summary** (`components/SummaryPhase.tsx`): `/api/summary` creates feedback; normal sessions save XP, streak, and session history. Suggested phrases are not auto-added to the deck.
- **Checkpoint** (`components/CheckpointPhase.tsx`): a separate `checkpoint` view launched from Home (not part of the normal session stepper), with its own hard-recall quiz, follow-up loop, results, and optional catch-up practice. See **Checkpoints** below.

### Answer checking

- `picture` and `choose` are fixed-choice checks.
- `build` is the tile/block-building drill and intentionally uses exact normalized comparison against the answer and listed alternatives (`lib/normalize.ts`). It does **not** call the AI checker.
- Free-typed `typeHint`, `typeStrict`, `script`, `translate`, and `listen` answers go to `/api/check-answer`, which uses the prompt in `lib/ai-prompts.ts` to judge meaning and naturalness rather than requiring an exact string match. `translate`/`listen` send `direction: "english"` with the source `sentence`; `/api/check-answer` accepts natural English paraphrases and checks that the meaning matches. If the AI service is unavailable, the client falls back to exact normalized matching (`normalizeEnglish`/`isCorrectEnglish` for English answers).
- The answer-check prompt explicitly accepts natural alternatives when the English prompt is ambiguous.

## Learning path and repeat practice

- `data/languages/<code>/curriculum.json` stores route stages, blocks, and optional learning units. Seed files in `content/` are read-only starting points. The app can rewrite the active language’s curriculum when routes are chosen or edited; do not assume it is read-only.
- `lib/path.ts` provides pure path helpers. `planLesson()` chooses the next unlearned active block, then puzzles after the route is learned. Learned pieces—not lesson history—determine the next normal lesson.
- `pathStatus().complete` marks the end-of-route state across all active stages. Home opens `components/NextPathways.tsx` when complete. GPT-5.4 `POST /api/pathways` generates three personalized previews from the active language, learner level, learned blocks, saved phrases, and recent session results/feedback. Each option includes 16 new blocks, four units, and three compact lesson previews (title, target-language pattern, meaning, and goal); validation retries once if needed. Choosing an option saves it through `POST /api/curriculum` with `action: "choose"`, then calls `/api/lesson-set` with the selected examples so GPT-6.2 Sol prepares and persists all lessons before returning Home. Ad-hoc route drafting/selection in `PathPanel` remains on GPT-5.4 and does not trigger bulk lesson preparation.
- `/test-pathway` uses the GPT-5.4 preview generator, but simulates completion in memory by treating active-route blocks as learned. It does not save progress/curriculum or call GPT-6.2 Sol; its pathway-start and practice controls are disabled.
- The **My learning path** panel (`components/PathPanel.tsx`) has a **Repeat lesson** action beside learned blocks. It generates a fresh practice lesson for that learned block; it does not replay a stored copy of the historical lesson. Learned blocks also have checkboxes for phrase-set practice (below).
- Repeat practice follows the lesson/roleplay/feedback flow but does not add cards or pieces, save a session, or award XP. An attempted repeat can still count as practice activity for the daily streak. It does not advance or replace the next normal lesson.
- `/api/lesson` accepts an optional `{ "repeatBlock": "..." }`, validates that it is an active learned block, and generates a fresh GPT-5.4 review lesson. Normal requests use a saved course lesson when available; otherwise they continue to use GPT-5.4 and `planLesson()`.

## Word/phrase-set practice

- **My learning path** is the primary entry: tick learned phrases in the route to practise them together in context. **My library** → **Practice set** remains a secondary picker for 1–6 saved words or learned path blocks. This is separate from the route. The practice footer (count, Clear, Practice selected) only appears while at least one item is selected.
- `POST /api/practice-set` resolves the selected targets against the learner's deck and pieces, then `lib/practice.ts` deterministically builds drills from the set: one multiple-choice and one writing drill per item, plus a build drill for spaced multi-word phrases. Multiple-choice distractors come from the selected set, so related phrases (for example yesterday/today/tomorrow) reinforce each other; a single selected phrase draws distractors from the learner's other known items. No AI request or progress write is involved.
- `components/SetPracticePhase.tsx` runs the drills with the shared `components/DrillView.tsx`. An item missed on the first try in a round is re-drilled in a new round of fresh drills until a round is answered correctly first try. Practice counts toward the daily streak but awards no XP and does not add cards, add pieces, or save a session.
- `app/page.tsx` has a separate `set` view launched from either picker; it hides the normal session stepper, takes a `distractors` snapshot from the learner's deck/pieces for single-item rounds, and returns home when done. The practice intro/round/done UI is phrase-oriented, not lesson/roleplay.

## Checkpoints

- Checkpoints are separate from normal sessions: when due and at least 10 distinct saved words/phrases exist, Home replaces the usual today's practice hero with the checkpoint reminder, and `app/page.tsx` uses a `checkpoint` view that hides the normal session stepper. Skipping snoozes the prompt, which brings the usual today's practice hero back. When fewer than 10 distinct words are saved, a waiting reminder appears above the usual hero.
- Cadence: `settings.checkpointEvery` defaults to 3 completed normal lessons (1–10, adjusted from the **Checkpoints** tab in the ⚙️ **Settings** menu). Only normal `finish-session` flows count; repeat practice, set practice, and checkpoints do not. Existing progress files without checkpoint fields are migrated as due immediately when `setupComplete` is not false. `checkpointDue` stays latched until completion.
- `lib/checkpoint.ts` builds 10 baseline `typeStrict` drills from distinct saved deck cards with no hints, choices, or romanization. It prioritizes `checkpointRetests` (up to 4), avoids `checkpointRecent` where possible, and falls back to other saved cards. Answers are checked client-side and correctness is withheld until the end.
- Missed answers can trigger up to 4 follow-up probes from untested cards in the same lesson batch, linked by `DeckCard.sessionId`/`SessionRecord.id` with an `addedOn` date fallback for legacy cards. Repeated misses prioritize a batch, no target repeats, and a correct probe cancels one baseline miss as evidence. Results separate the baseline `/10` from the follow-up score and list weak batches with at least 2 misses.
- Completing updates `checkpointRecent`/`checkpointRetests` (correct answers clear retests), resets the cadence, clears any snooze, and records streak activity. Checkpoints award no XP, add no cards, and do not change SRS scheduling. Optional catch-up practice drills all missed items through `SetPracticePhase` with a prebuilt `initialSet`, bypassing the 6-item practice-set limit; catch-up is also XP-free and does not change SRS.
- Skipping offers Tomorrow (1 day), In 3 days, or In a week. `checkpointSnoozedUntil` hides the prompt while keeping the checkpoint due.
- `/preview/checkpoints` demonstrates the settings, Home prompt, question, and results UI.
- `/preview/translation-drills` demonstrates the read-and-translate and listen-and-translate lesson levels.

## AI prompts and validation

- All editable AI prompt builders are centralized in `lib/ai-prompts.ts`; edit the relevant builder there. Language behavior (name, script, spelling, spacing, examples) comes from `lib/language-mapping.json`.
- API handlers validate and shape model output. `/api/lesson` checks that answers and translation/listening sentences use allowed vocabulary, that drill kinds/answers are valid, requires both `translate` and `listen` drills with English answers and target-script sentences, and retries if a generated lesson is incomplete. Review lessons may deliberately reuse a previously taught pattern.
- `/api/lesson-set` generates route lessons in block order with GPT-6.2 Sol, validating each against the same shared lesson validator used by `/api/lesson`. Prior generated blocks/patterns are supplied to later lessons as the learner's course sequence. Lessons are stored incrementally per language/stage; a retry resumes missing lessons.
- `/api/placement` uses GPT-5.4 to validate generated questions and routes, including target-script checks, before saving them. The learner's explicit **Start learning** action then triggers GPT-6.2 Sol bulk preparation for the first route.
- `/api/roleplay` cleans target text and retries malformed replies once. It normalizes `feedback.mood` to the five allowed mood values, falling back to `neutral` when missing or invalid. Roleplay prompts define target-only fields and require `reply.english` to be a full English translation with no target characters, pinyin, or gloss pairs. Mandarin `courseGuidance` only allows pinyin in explicitly romanized fields.
- `lib/validate.ts` has shared sanitizers. Keep server-side OpenAI calls and filesystem persistence out of client components.

## Toolbar and settings

- The header top-right has the ✨ AI help button (`components/HelpChat.tsx`), the ⚙️ settings button (`components/SettingsMenu.tsx`), and, during a session, Leave (or Back from pathway review).
- Settings opens a modal with vertical tabs: Voice, Checkpoints, and Appearance. Voice and Checkpoints only appear after setup is complete; Appearance (dark mode and sound effects) is always available. Tabs support arrow-key/Home/End navigation and preserve the last-used section while the page stays open. Escape, backdrop click, ✕, and Done close it.
- Settings save immediately through the existing `/api/progress` `settings` action; theme and sound use `lib/theme.ts` and `lib/sfx.ts`, and the last selected Settings tab is remembered in `localStorage` (`settings-tab`). Settings tabs are **Voice**, **Sprite**, **Checkpoints**, and **Appearance**. The Voice tab includes the **Read replies aloud** toggle (`tutorSpeechEnabled`). The Sprite tab (`components/MySpriteSettings.tsx`) edits the shared learner look through `/api/user-sprite` and the active language’s learner speech settings through `/api/progress`, including **Speak my replies**; it previews speaking mouths, voice/speed samples, and the learner-then-tutor turn timing.

## Audio and speech

- Speech input uses browser Web Speech recognition where supported (best in Chrome/Edge), using the mapping locale.
- Speech playback uses the browser-native `speechSynthesis` API for all calls (clicked speaker buttons and autoplay), preferring a voice matching the mapping locale. Playback accepts optional start/end callbacks used by roleplay sprites to track actual utterance state, plus optional per-utterance voice/rate overrides that leave the global tutor preferences unchanged. There is no AI/API TTS request or audio cache. The lesson `listen` drill autoplays its sentence on mount, offers unlimited replay, and shows browser speech errors/status.
- The **Voice** tab in the ⚙️ Settings menu lists only the browser’s actual installed voices for the active language (with inferred male/female labels where possible). Selecting a voice immediately previews it with the language greeting; the chosen voice URI is saved as `settings.speechVoice` in that language’s progress and used for playback. Empty means automatic. The tab also has a **Speed** slider (0.5×–1.5× in 0.05 steps, default 0.9×); releasing it previews the greeting at the new rate and saves `settings.speechRate`. `speech.ts` holds the preferred voice and rate for the current session; spoken replies and roleplay use both. The **Sprite** tab separately manages the active language’s learner speech: `learnerSpeechEnabled` (default on), `learnerSpeechVoice` (default automatic), and `learnerSpeechRate` (default 0.9×), each independent of the tutor settings. Roleplay passes explicit voice/rate overrides to `speakLanguage` for learner utterances so tutor defaults are never mutated.
- If browser voices fail to load or speak, the speaker button reports the error.

## Progress and persistence

`Progress` is defined in `lib/types.ts`: settings (including `targetLanguage`, `level`, `speechLevel`, `strict`, `speechVoice`, `speechRate`, `checkpointEvery`, `tutorSpeechEnabled`, `learnerSpeechEnabled`, `learnerSpeechVoice`, `learnerSpeechRate`), `setupComplete`, `placementComplete`, deck, patterns covered, learned pieces, session history (up to 60), activity date/streak, XP, and checkpoint state (`checkpointLessons`, `checkpointDue`, `checkpointSnoozedUntil`, `checkpointRecent`, `checkpointRetests`). `lib/progress.ts` serializes writes through a promise queue and creates directories on first write. The shared learner sprite appearance is stored separately in `data/user-sprite.json` through `lib/user-sprite-store.ts` so it applies across languages; missing or invalid fields normalize to defaults. Treat `data/` and backups as learner data; never delete or overwrite them casually.

- Each language has its own progress file, so decks, pieces, sessions, and XP never mix. Legacy `data/progress.json` is migrated to `data/languages/<code>/progress.json` with a backup. `data_kr/`, `data_ch/`, and other `data_*` folders are deliberately ignored.
- `data/languages/<code>/lesson-sets.json` stores prepared full lessons by stage ID and curriculum signature. Lessons are written as they validate, so a failed bulk preparation can resume with the remaining blocks; edits to a stage make its cached set stale and fall back to GPT-5.4 generation.
- `addCards` deduplicates on target text and can store a `sessionId` linking cards to a normal lesson batch. `addPiece` only adds a course block once. Sessions can store an `id` for the same batch link; legacy cards without a session ID fall back to their `addedOn` date.
- `/api/progress` actions include `setup`, `settings`, `activity`, `review`, `add-cards`, `edit-card`, `add-piece`, and `finish-session`.
- `/api/user-sprite` reads and writes the shared normalized learner sprite appearance.
- Normal completed sessions record XP, pattern history, and checkpoint cadence progress; repeat practice, set practice, and checkpoints deliberately skip XP/history/lesson-count writes.
- SRS timing is defined in `lib/srs.ts`; XP values and level calculation are in `lib/game.ts`.

## Patch notes

- `lib/patch-notes.ts` holds the release history oldest to newest (latest is currently `v3.0.1`) and user-facing change sections. Update it with each release. A section may set `preview` to one of the current preview ids (`practice-set`, `challenge-mode`, `speech-playback`, `voice-picker`, `speech-speed`, `next-pathways`, `patch-notes-preview`, `roleplay-sprite`, `roleplay-moods`, `app-icon-buttons`, `checkpoints`, `translation-drills`, `settings-menu`, `learner-sprite`); `components/PatchNotePreview.tsx` renders those previews with real app markup/CSS so visual changes can be shown inside the patch note.
- On load, `components/PatchNotesModal.tsx` calls `GET /api/patch-notes` and shows a dismissible modal listing every release the learner has not seen yet (so multiple missed releases all appear). Dismissing it calls `POST /api/patch-notes` with the shown versions, which merges them into `seenVersions` in `data/patch-notes.json`; legacy `seenVersion` records are migrated automatically.

## API map

Routes live in `app/api/` and are catalogued with request/response shapes in `API_ENDPOINTS.md`:

- `/api/check-answer` — AI judgement for free-typed answers.
- `/api/checkpoint` — start, follow up, complete, and skip hard-recall checkpoints.
- `/api/curriculum` — get/edit routes and request route/block suggestions.
- `/api/fix-card` — propose a flashcard correction.
- `/api/help` — learner help chat.
- `/api/lesson` — normal next lesson or explicit repeat lesson (includes `translate` and `listen` drills).
- `/api/lesson-set` — prepares/persists a complete route lesson set with GPT-6.2 Sol after placement or post-completion pathway selection.
- `/api/patch-notes` — unseen patch-notes releases and marking them seen.
- `/api/pathways` — personalized next-pathway generation, available after all active route blocks are learned.
- `/api/placement` — generate a placement test and assess it into a level plus first route.
- `/api/practice-set` — deterministic drills for a hand-picked set of known words or phrases.
- `/api/progress` — progress and settings actions.
- `/api/roleplay` — roleplay replies and learner-message feedback.
- `/api/user-sprite` — shared learner sprite appearance.
- `/api/summary` — end-of-session feedback.
- `/api/test-pathway` — AI-generated `/test-pathway` preview using simulated route completion; it does not write learner data.

## Useful file map

- `app/page.tsx`: top-level state, session routing, and completed-route pathway flow.
- `app/globals.css`: theme variables and app styling.
- `components/`: Home, setup, placement, learning path, lesson, review, roleplay, summary, word/phrase-set practice, checkpoints, library, games, help, speech controls, and the toolbar settings menu.
- `components/DrillView.tsx`: shared drill renderer used by lessons and word/phrase-set practice, including sentence translation and listen/replay/subtitles UI for `translate`/`listen` drills.
- `components/RoleplaySprite.tsx`: language-mapped pixel sprite with shared mood expressions and approximate mouth/idle animation for spoken roleplay replies.
- `lib/roleplay-sprite.ts`: shared roleplay mood definitions, normalization/validation, expression data, and fixed-width Unicode sprite-art builder used by `/sprite` and live roleplay.
- `components/SetPracticePhase.tsx`: word/phrase-set practice rounds and the repeat-until-first-try loop; accepts an optional prebuilt `initialSet` for checkpoint catch-up.
- `components/CheckpointPhase.tsx`: checkpoint quiz, follow-up probes, results, and catch-up handoff.
- `components/CheckpointSettings.tsx`: checkpoint frequency/status content and saving panel used by Settings.
- `lib/checkpoint.ts`: checkpoint selection, batch linking, follow-up probes, weak-batch summaries, skip/cadence helpers.
- `components/PatchNotesModal.tsx`: dismissible patch-notes modal.
- `components/PatchNotePreview.tsx`: preview renderer for visual changes in patch notes.
- `components/VoiceSettings.tsx`: voice and speed content with installed-voice list, speed slider, and greeting preview used by Settings.
- `components/LearnerSpriteIllustration.tsx`: layered SVG learner head with composable hair/headwear, skin, face details, and speaking mouth frames, used by roleplay, Settings, and previews.
- `components/LearnerSprite.tsx`: client learner sprite wrapper with speaking mouth frames, accent styling, and reduced-motion handling.
- `components/MySpriteSettings.tsx`: Settings → Sprite editor for shared appearance, headwear unlocks, learner voice/speed, samples, and turn-timing preview.
- `lib/user-sprite.ts`: shared learner sprite catalogs, types, defaults, normalization, summary, headwear unlock/national-hat helpers, and production picker options.
- `lib/user-sprite-store.ts`: server-side JSON persistence for `data/user-sprite.json`.
- `components/SettingsMenu.tsx`: toolbar cog button and modal with vertical Voice, Sprite, Checkpoints, and Appearance tabs.
- `components/NextPathways.tsx`: shared end-of-route completion screen and pathway grid used by Home and `/test-pathway`.
- `components/PathwayCard.tsx`: pathway card with theme, unit route track, example lessons, and all-lessons disclosure.
- `app/icon.svg`: pixel-art roleplay sprite favicon, served automatically as the browser app icon.
- `app/test-pathway/page.tsx`: AI-generated, read-only preview harness for the next-pathways screen.
- `app/preview/checkpoints/page.tsx`: read-only preview of checkpoint settings, Home prompt, question, and results UI.
- `app/preview/translation-drills/page.tsx`: read-only preview of the read-and-translate and listen-and-translate lesson levels, including play/subtitles controls; waits for saved voice/rate settings before rendering drill audio.
- `app/preview/settings-menu/page.tsx`: read-only preview of the cog settings menu that groups voice, checkpoints, and appearance behind vertical tabs, with AI help as its own button to the left of the cog.
- `app/preview/my-sprite/page.tsx`: read-only Phase 1 preview at `/preview/my-sprite` for the layered-SVG learner sprite and its controls. Production uses the same shared catalog and `LearnerSprite` renderer, but the persisted editor lives in Settings → Sprite (`components/MySpriteSettings.tsx`) rather than on this route. Headwear order is beanie, cap, top hat, fedora, headset, crown, bandana, then the active language’s traditional hat; production unlocks generic hats at levels 10–70 and the traditional hat at level 80. **Hat colour** appears only for colorable headwear; hats tuck hair underneath while headsets/bandanas leave it visible. The preview’s Max level switch and all four traditional hats are design-harness only.
- `app/sprite/page.tsx`: interactive Unicode text-art preview at `/sprite`, using browser speech playback and selectable short/long active-language samples plus English glosses to compare the shared roleplay AI moods (`happy`, `sad`, `angry`, `confused`, `neutral`) in centered, roleplay-style reply rows.
- `lib/pathway-generation.ts`: shared personalized pathway generation and validation for production and preview APIs.
- `lib/course-lesson-generation.ts`, `lib/lesson-set-store.ts`: sequential full-course lesson preparation, shared lesson validation, and per-language/stage persistence/resume.
- `lib/patch-notes.ts`: release history, notes/section preview ids, and seen-version persistence (`data/patch-notes.json`).
- `lib/ai-prompts.ts`: centralized AI prompt text, including placement.
- `lib/openai.ts`: model configuration, `askJson`, and shared error handling.
- `lib/practice.ts`: deterministic drills for a hand-picked word/phrase set; single-item sets draw distractors from other known items.
- `lib/check.ts`: shared answer checking, including the optional AI judgement for typed answers.
- `lib/language-mapping.json`, `lib/languages.ts`: language metadata and helpers, including optional multiline `spriteHatArt` drawings and `promptExamples.longSentence` samples used by `/sprite`.
- `lib/language-store.ts`: active-language file.
- `lib/curriculum-file.ts`: per-language curriculum read/write and legacy seeds.
- `lib/path.ts`: curriculum planning helpers.
- `lib/progress.ts`, `lib/srs.ts`: progress persistence and spaced repetition.
- `lib/speech.ts`: browser speech input, native speech synthesis playback, voice options/gender labels, and selected voice/rate preferences. `speakLanguage` accepts optional per-utterance `voiceURI`/`rate` overrides (used by previews) without changing the saved tutor preferences.
- `lib/learner-sprite-preview.ts`: compatibility re-export shim for the Phase 1 preview imports; canonical learner sprite catalogs/helpers live in `lib/user-sprite.ts`.
- `lib/use-saved-speech.ts`: preview-page hook that loads saved progress and applies the learner’s active language, voice, and speech rate before preview audio plays.
- `lib/speech-rate.ts`: shared speech-rate range, default, normalization, and formatting helpers.
- `API_ENDPOINTS.md`: API endpoint catalog.

## Working conventions and checks

- Keep server-only code (OpenAI keys, filesystem access) out of client components.
- Use `button.ghost` for secondary text actions (Back, Cancel, Clear, Leave, and similar) rather than underlined text links.
- Preserve each language’s course guidance (for Korean, casual-first: 반말 before polite speech). This comes from the mapping.
- For meaningful code changes, run `npm run build && npm run typecheck`. There are no automated tests.
- Restart `npm run dev` after changing `.env.local`.
- Do not assume previous progress counts or state: inspect `data/language.json` and `data/languages/` if current learner data matters.
