# API endpoints

All routes are local Next.js App Router handlers under `app/api/`. JSON errors use `{ "error": "..." }`. The browser calls them through `lib/api.ts`.

## AI prompt editing

AI instructions are centralized in [`lib/ai-prompts.ts`](lib/ai-prompts.ts). Language names, scripts, examples, spelling guidance, and writing prompts come from [`lib/language-mapping.json`](lib/language-mapping.json). Edit the named prompt builder or mapping entry to change how the tutor behaves; request validation and response shaping remain in the route handlers. The OpenAI key and model configuration stay server-side in `lib/openai.ts`: GPT-5.4 handles general requests and pathway previews; GPT-6.2 Sol is used only by `/api/lesson-set` to author a complete course after placement or an explicit completed-route pathway choice.

Target-language text uses the neutral `target` field throughout request and response JSON. Legacy `korean` / `chinese` fields are accepted where useful during migration.

## Routes

### `POST /api/lesson`

```json
{ "repeatBlock": "먹자" }
```

No fields are required for the next planned lesson. Intro lessons prepared in a stored course set are returned from that set; legacy/ad-hoc routes and puzzle lessons are generated on demand with GPT-5.4. `repeatBlock` always generates a fresh practice lesson with GPT-5.4. Returns a `Lesson`: lesson mode, pattern, drills, vocabulary, and optional learning-unit context. Drills include `picture`, `choose`, `build`, `typeHint`, `typeStrict`, optional `script`, and the final `translate` and `listen` drills. `translate`/`listen` keep the target-language sentence in `sentence`; their `answer` and `alternatives` are English translations.

### `POST /api/practice-set`

```json
{ "targets": ["오늘", "어제", "내일"] }
```

Builds a deterministic practice round from 1–6 known words or phrases the learner already owns (saved deck cards or learned path blocks). Returns `{ "words": Phrase[], "drills": PracticeSetDrill[] }`. Each item gets a multiple-choice and a writing drill, with an optional build drill for multi-word phrases. Choices come from the selected set, or from the learner's other known items when only one is selected. No AI request is made and no progress is written. The client re-drills missed items in later rounds until a round is answered correctly first try. Learned path phrases can be selected directly from **My learning path**.

### `/api/checkpoint`

Hard-recall checkpoints are available when the learner has at least 10 distinct saved words or phrases and a checkpoint is due. `POST` uses an `action` field:

| Action | Body | Response |
| --- | --- | --- |
| `start` | `{ "action": "start" }` | `{ "words": Phrase[], "drills": CheckpointDrill[] }` (10 baseline `typeStrict` drills). Returns 409 when no checkpoint is due or fewer than 10 distinct saved items exist. |
| `follow-up` | `{ "action": "follow-up", "answers": CheckpointAnswer[] }` | `{ "drill": CheckpointDrill \| null, "word"?: Phrase }`. Picks up to 4 probes from batch-linked misses without repeating a target. |
| `complete` | `{ "action": "complete", "answers": CheckpointAnswer[] }` | `{ "progress": Progress, "weakBatches": CheckpointWeakBatch[] }`. Updates recent/retest target lists, resets the cadence, records daily streak activity, and returns batches with multiple misses. No XP or SRS changes. |
| `skip` | `{ "action": "skip", "days": 1 \| 3 \| 7 }` | Updated `Progress`; keeps the checkpoint due but snoozes it until the later date. Returns 409 when no checkpoint is due. |

`CheckpointAnswer` is `{ "target": string, "ok": boolean, "phase": "baseline" \| "follow-up" }`. Client-side answer checking is used for these drills; checkpoint routes do not call `/api/check-answer`.

### `POST /api/placement`

Used once per language before the first route exists (`progress.placementComplete` is false). Post an `action`:

```json
{ "action": "start" }
```

Returns `{ "questions": PlacementQuestion[] }`: a short mix of multiple-choice and typing questions. `PlacementQuestion` has `id`, `kind` (`choice` or `type`), `prompt`, `hint`, `choices`, `answer`, `alternatives`, `romanization`, and `emoji`.

```json
{
  "action": "assess",
  "questions": [],
  "answers": [{ "id": 0, "answer": "..." }]
}
```

Judges the answers with GPT-5.4, saves the estimated level to settings, writes a tailored first route, and marks placement complete. Returns `{ "level": "beginner|elementary|intermediate", "summary": string, "stages": Stage[], "progress": Progress }`. When the learner presses **Start learning**, the client calls `/api/lesson-set` to prepare and persist the route's complete lesson set with GPT-6.2 Sol before entering Home.

### `POST /api/lesson-set`

```json
{
  "stageId": "stage-2",
  "examples": [{ "blockTarget": "...", "title": "...", "target": "...", "english": "...", "goal": "...", "emoji": "💬" }],
  "guidance": "Optional placement summary"
}
```

Uses GPT-6.2 Sol at medium reasoning effort (high on validation retry) to prepare the complete intro lesson set for an active route, one lesson for each block in route order. Pathway examples and placement guidance are optional context. Valid lessons are saved incrementally in `data/languages/<code>/lesson-sets.json`, so retrying resumes from completed lessons. Returns `{ "stageId": string, "lessonCount": number }` when the full set is ready.


### `POST /api/check-answer`

```json
{ "guess": "나 몰라", "answer": "몰라", "prompt": "Write this in Hangul" }
```

Optional fields: `direction` (`"target"` by default, or `"english"` for translation drills) and `source` (the target-language sentence for English-translation checks). Returns `{ "ok": boolean, "note": string, "answer": string }`. The active language and speech level are read from progress.

### `POST /api/roleplay`

```json
{
  "scenario": { "character": "...", "setting": "...", "goal": "..." },
  "pattern": { "target": "...", "english": "..." },
  "history": [{ "role": "teacher", "text": "...", "english": "..." }],
  "learnerMessage": "..."
}
```

`learnerMessage` may be omitted for the tutor's opening turn. Returns a `RoleplayReply` containing a target-language/English tutor reply and optional learner feedback. `reply.target` and `feedback.target` are target-script text only (pinyin/romanization/English annotations are stripped for non-Latin languages); `reply.english` is a plain English translation without target characters, pinyin, or gloss pairs. When feedback is present it includes `mood`, one of `happy`, `sad`, `angry`, `confused`, or `neutral`; missing or invalid moods are normalized to `neutral`. The opening turn has `feedback: null`. Teacher `english` values in `history` are included in the model transcript to keep continuity. Invalid model output, or a reply that repeats or near-repeats an earlier tutor line, is retried once before returning the second reply (hard validation errors still fail if the retry is invalid).

### `POST /api/summary`

```json
{
  "pattern": { "title": "...", "target": "...", "english": "..." },
  "transcript": [],
  "feedbacks": [],
  "drills": {}
}
```

Returns a `Summary` with `wentWell`, `toFix`, `remember`, and suggested phrases.

### `POST /api/help`

```json
{ "question": "How do I say ...?", "history": [{ "role": "user", "text": "..." }] }
```

Returns `{ "answer": string }`. The answer may contain simple Markdown, rendered in the help chat.

### `POST /api/fix-card`

```json
{ "card": { "target": "...", "english": "..." }, "correction": "..." }
```

Returns a proposed corrected card and a `verdict` of `fix` or `keep`. The client must get the learner's approval before saving a correction.

### `/api/patch-notes`

- `GET` returns the unreleased-to-the-learner patch notes `{ "releases": [{ "version": string, "title": string, "sections": [{ "heading": string, "items": string[], "preview"?: string }] }], "unseen": boolean }`. Releases are ordered oldest to newest and exclude any version recorded as seen. A section’s optional `preview` id renders a live UI preview component in the modal.
- `POST` with an optional `{ "versions": string[] }` records those versions as seen in `data/patch-notes.json` (omitting `versions` marks all known releases seen) and returns `{ "ok": true, "seenVersions": string[] }`.

### `/api/curriculum`

All operations use the active language's curriculum file.

- `GET` returns `{ "stages": Stage[] }`.
- `POST` uses an `action` field:

| Action | Additional fields | Response |
| --- | --- | --- |
| `routes` | `request?` | `{ "routes": Stage[] }` |
| `suggestions` | — | `{ "blocks": Block[] }` |
| `choose` | `route` | `{ "stages": Stage[], "stageId": string }` |
| `add-block` | `stageId`, `block` | `{ "stages": Stage[] }` |
| `add-blocks` | `stageId`, `request` | `{ "stages": Stage[] }` |
| `replace-block` | `stageId`, `target`, `request` | `{ "stages": Stage[] }` |
| `move-block` | `stageId`, `target`, `direction` (`up` or `down`) | `{ "stages": Stage[] }` |
| `remove-block` | `stageId`, `target` | `{ "stages": Stage[] }` |

### `POST /api/pathways`

```json
{ "request": "travel and meeting people" }
```

`request` is optional and limited to 300 characters. Available after every block in every active route has been learned; otherwise it returns HTTP 409. GPT-5.4 generates three personalized pathway previews using the active language, learner level, learned blocks, saved phrases, and recent lesson results and feedback. Each option has 16 new blocks in four units of four, plus three compact example lessons. Returns `{ "language": LanguageCode, "routeTitle": string, "learnedCount": number, "dueCount": number, "pathways": PathwayOption[] }`. Generation does not write progress or curriculum. After a selection, the client saves the route with `/api/curriculum` and calls `/api/lesson-set` with its stage ID and examples; GPT-6.2 Sol then prepares all lessons.

### `/api/test-pathway` (`GET`, `POST`)

Preview endpoint for `/test-pathway`; it uses the same GPT-5.4 preview generation and response shape as `POST /api/pathways` but simulates completion in memory by treating blocks in active routes as learned. It does not write learner data or call GPT-6.2 Sol.

`POST /api/test-pathway` accepts the same optional `{ "request": string }` theme request as `/api/pathways` and regenerates the preview. The preview page disables pathway-start and practice actions, so it never changes the learner's course or starts a session.

### `/api/progress`

- `GET` returns the active language's complete `Progress` record.
- `POST` uses an `action` field:

| Action | Additional fields | Response |
| --- | --- | --- |
| `setup` | `targetLanguage` | Updated `Progress`; selects an enabled language and starts placement (`placementComplete: false`) |
| `activity` | — | Updated `Progress`; records a meaningful practice day for the streak |
| `settings` | `settings` (`level`, `speechLevel`, `strict`, `speechVoice`, `speechRate`, `checkpointEvery`, optional `targetLanguage`, `tutorSpeechEnabled`, `learnerSpeechEnabled`, `learnerSpeechVoice`, `learnerSpeechRate`) | Updated `Progress`; `speechRate` is clamped to 0.5–1.5× in 0.05 steps and defaults to 0.9×; `checkpointEvery` is clamped to 1–10 and defaults to 3; tutor/learner speech flags are preserved per language (`tutorSpeechEnabled` defaults to true; `learnerSpeechEnabled` defaults to true, `learnerSpeechVoice` to automatic, `learnerSpeechRate` to 0.9×) |
| `review` | `id`, `remembered` | Updated `Progress` |
| `add-cards` | `cards`, `source?`, `sessionId?` | Updated `Progress`; `sessionId` links cards to the normal lesson batch for follow-up probes |
| `edit-card` | `id`, `card` | Updated `Progress` |
| `add-piece` | `target` | Updated `Progress` |
| `finish-session` | `record` (including `patternTarget`, optional `sessionId`) | Updated `Progress`; saves the session and streak, increments completed normal lessons toward the checkpoint cadence |

### `/api/user-sprite`

- `GET` returns the shared learner sprite appearance as a normalized `LearnerSpriteAppearance`. Missing or malformed fields fall back to defaults; this preference is shared across all languages and stored in `data/user-sprite.json`.
- `POST` accepts a partial or complete `LearnerSpriteAppearance`, merges it over the saved appearance, validates every option ID against the catalog, persists the normalized result, and returns the saved appearance. Unknown option IDs are dropped in favor of the defaults. Headwear uses one logical `national` ID whose art is resolved from the active language at render time.

`Progress` includes checkpoint persistence fields `checkpointLessons`, `checkpointDue`, `checkpointSnoozedUntil`, `checkpointRecent`, and `checkpointRetests`. Existing progress files without checkpoint fields are migrated as due immediately when `setupComplete` is not false. `Progress`, `Stage`, `Block`, `Lesson`, `RoleplayReply`, and `Summary` shapes are defined in [`lib/types.ts`](lib/types.ts).
