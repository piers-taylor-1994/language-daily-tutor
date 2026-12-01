# Korean Daily Tutor — Project Context

Reference for future agents. Verified against the code on 2026-11-27. The workspace is not a git repository.

## What it is

A local, single-user Next.js web app for short daily Korean practice. The learner is an English speaker learning conversational Korean, currently casual-first (반말). The app is visual and gamified: it uses emojis, sound-based mnemonics, XP, levels, combos, streaks, sound effects, and bonus games.

## Stack and configuration

- Next.js 15 App Router, React 19, TypeScript 5, plain CSS in `app/globals.css`.
- OpenAI SDK v5. `gpt-5.4` is used for tutor/agent JSON requests (`MODEL` and `ROLEPLAY_MODEL` in `lib/openai.ts`).
- `OPENAI_API_KEY` is server-only in `.env.local`. Never expose or print it.
- JSON-file persistence; no database. `content/curriculum.json` contains the editable route and `data/progress.json` contains learner progress.
- Commands: `npm run dev`, `npm run build`, `npm run start`, `npm run typecheck`. No test framework or linter is configured.

## Session flow (`app/page.tsx`)

Normal flow is Home → Warm-up/review (skipped if no cards are due) → Lesson → Roleplay → Summary.

- **Review** (`components/ReviewPhase.tsx`): due Leitner cards.
- **Lesson** (`components/LessonPhase.tsx`): `/api/lesson` generates the next lesson. Intro lessons teach one path block; puzzle lessons combine known blocks. The six drill kinds are `picture`, `choose`, `build`, `typeHint`, `typeStrict`, and `hangul`, followed by bonus games when enough vocabulary is available.
- **Roleplay** (`components/RoleplayPhase.tsx`): `/api/roleplay` returns the tutor reply and optional judgement of the learner’s response. Natural, understandable answers are accepted as `ok`.
- **Summary** (`components/SummaryPhase.tsx`): `/api/summary` creates feedback; normal sessions save XP, streak, and session history. Suggested phrases are not auto-added to the deck.

### Answer checking

- `picture` and `choose` are fixed-choice checks.
- `build` is the tile/block-building drill and intentionally uses exact normalized comparison against the answer and listed alternatives (`lib/normalize.ts`). It does **not** call the AI checker.
- Free-typed `typeHint`, `typeStrict`, and `hangul` answers go to `/api/check-answer`, which uses the prompt in `lib/ai-prompts.ts` to judge meaning and naturalness rather than requiring an exact string match. If the AI service is unavailable, the client falls back to exact normalized matching.
- The answer-check prompt explicitly accepts natural alternatives when the English prompt is ambiguous (for example, both 같이 먹을래? and 같이 먹고 싶어? for “Want to eat together?”).

## Learning path and repeat practice

- `content/curriculum.json` stores route stages, blocks, and optional learning units. The app can rewrite this file when routes are chosen or edited; do not assume it is read-only.
- `lib/path.ts` provides pure path helpers. `planLesson()` chooses the next unlearned active block, then puzzles after the route is learned. Learned pieces—not lesson history—determine the next normal lesson.
- The **My learning path** panel (`components/PathPanel.tsx`) has a **Repeat lesson** action beside learned blocks. It generates a fresh practice lesson for that learned block; it does not replay a stored copy of the historical lesson.
- Repeat practice follows the lesson/roleplay/feedback flow but does not add cards or pieces, save a session, or award XP. An attempted repeat can still count as practice activity for the daily streak. It does not advance or replace the next normal lesson.
- `/api/lesson` accepts an optional `{ "repeatBlock": "..." }`, validates that it is an active learned block, and generates a review lesson. Normal requests without `repeatBlock` continue to use `planLesson()`.

## AI prompts and validation

- All editable AI prompt builders are centralized in `lib/ai-prompts.ts`; edit the relevant builder there.
- API handlers validate and shape model output. `/api/lesson` checks that answers use allowed vocabulary, that drill kinds/answers are valid, and retries once if a generated lesson is incomplete. Review lessons may deliberately reuse a previously taught pattern.
- `lib/validate.ts` has shared sanitizers. Keep server-side OpenAI calls and filesystem persistence out of client components.

## Audio and speech

- Speech input uses browser Web Speech recognition where supported (best in Chrome/Edge).
- Clicking a `SpeakButton` uses `POST /api/speech`, which generates Korean MP3 using OpenAI `tts-1` and the `alloy` voice. Generated object URLs are cached in memory for the page session (up to 50 phrases), avoiding repeat TTS calls for cached phrases. Each new phrase can incur TTS API usage.
- Calls made without a user gesture, such as autoplay, continue to use native `speechSynthesis` to respect browser autoplay restrictions.
- The learner’s Chrome listed Korean voices but failed to start native speech; this is why clicked speaker buttons use generated TTS. If generated playback fails, the speaker button reports the error.
- TTS endpoint is documented in `API_ENDPOINTS.md`.

## Progress and persistence

`Progress` is defined in `lib/types.ts`: settings, deck, patterns covered, learned pieces, session history (up to 60), activity date/streak, and XP. `lib/progress.ts` serializes writes through a promise queue and creates `data/` on first write. Treat `data/progress.json` and backups as learner data; never delete or overwrite them casually.

- `addCards` deduplicates on Korean text. `addPiece` only adds a course block once.
- `/api/progress` actions include `settings`, `activity`, `review`, `add-cards`, `edit-card`, `add-piece`, and `finish-session`.
- Normal completed sessions record XP and pattern history; repeat practice deliberately skips these writes.
- SRS timing is defined in `lib/srs.ts`; XP values and level calculation are in `lib/game.ts`.

## API map

Routes live in `app/api/` and are catalogued with request/response shapes in `API_ENDPOINTS.md`:

- `/api/check-answer` — AI judgement for free-typed answers.
- `/api/curriculum` — get/edit routes and request route/block suggestions.
- `/api/fix-card` — propose a flashcard correction.
- `/api/help` — learner help chat.
- `/api/lesson` — normal next lesson or explicit repeat lesson.
- `/api/progress` — progress and settings actions.
- `/api/roleplay` — roleplay replies and learner-message feedback.
- `/api/speech` — generated speech audio (`audio/mpeg`).
- `/api/summary` — end-of-session feedback.

## Useful file map

- `app/page.tsx`: top-level state and session routing.
- `app/globals.css`: theme variables and app styling.
- `components/`: Home, learning path, lesson, review, roleplay, summary, library, games, help, and speech controls.
- `lib/ai-prompts.ts`: centralized AI prompt text.
- `lib/openai.ts`: model configuration, `askJson`, and shared error handling.
- `lib/path.ts`: curriculum planning helpers.
- `lib/progress.ts`, `lib/srs.ts`: progress persistence and spaced repetition.
- `lib/speech.ts`: browser speech input, native autoplay speech, and generated-audio playback/cache.
- `API_ENDPOINTS.md`: API endpoint catalog.

## Working conventions and checks

- Keep server-only code (OpenAI keys, filesystem access) out of client components.
- Preserve the casual-first course approach; polite speech is introduced later as a deliberate contrast.
- For meaningful code changes, run `npm run build && npm run typecheck`. There are no automated tests.
- Restart `npm run dev` after changing `.env.local`.
- Do not assume previous progress counts or state: inspect `data/progress.json` if current learner data matters.
