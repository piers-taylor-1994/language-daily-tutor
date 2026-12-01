# API endpoints

All routes are local Next.js App Router handlers under `app/api/`. JSON errors use `{ "error": "..." }`. The browser calls them through `lib/api.ts`.

## AI prompt editing

AI instructions are centralized in [`lib/ai-prompts.ts`](lib/ai-prompts.ts). Edit the named prompt builder there to change how the tutor behaves; request validation and response shaping remain in the route handlers. The OpenAI key and model configuration stay server-side in `lib/openai.ts`.

## Routes

### `POST /api/speech`

```json
{ "text": "안녕하세요" }
```

Generates Korean speech with the server-side OpenAI TTS model and returns `audio/mpeg`. Audio URLs are cached in memory for the current page session, so replaying the same phrase does not create another TTS request.

### `POST /api/lesson`

No request fields required. Generates the next planned lesson.

- Returns a `Lesson`: lesson mode, pattern, drills, vocabulary, and optional learning-unit context.
- Errors if the curriculum has no next lesson or generation fails.

### `POST /api/check-answer`

```json
{ "guess": "나 몰라", "answer": "몰라", "prompt": "Write this in Hangul" }
```

- Returns `{ "ok": boolean, "note": string, "answer": string }`.

### `POST /api/roleplay`

```json
{
  "scenario": { "character": "...", "setting": "...", "goal": "..." },
  "pattern": { "korean": "...", "english": "..." },
  "history": [{ "role": "teacher", "text": "..." }],
  "learnerMessage": "..."
}
```

`learnerMessage` may be omitted for the tutor's opening turn. Returns a `RoleplayReply` containing a Korean/English tutor reply and optional learner feedback.

### `POST /api/summary`

```json
{
  "pattern": { "title": "...", "korean": "...", "english": "..." },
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
{ "card": { "korean": "...", "english": "..." }, "correction": "..." }
```

Returns a proposed corrected card and a `verdict` of `fix` or `keep`. The client must get the learner's approval before saving a correction.

### `/api/curriculum`

- `GET` returns `{ "stages": Stage[] }`.
- `POST` uses an `action` field:

| Action | Additional fields | Response |
| --- | --- | --- |
| `routes` | `request?` | `{ "routes": Stage[] }` |
| `suggestions` | — | `{ "blocks": Block[] }` |
| `choose` | `route` | `{ "stages": Stage[] }` |
| `add-block` | `stageId`, `block` | `{ "stages": Stage[] }` |
| `add-blocks` | `stageId`, `request` | `{ "stages": Stage[] }` |
| `replace-block` | `stageId`, `korean`, `request` | `{ "stages": Stage[] }` |
| `move-block` | `stageId`, `korean`, `direction` (`up` or `down`) | `{ "stages": Stage[] }` |

### `/api/progress`

- `GET` returns the complete `Progress` record.
- `POST` uses an `action` field:

| Action | Additional fields | Response |
| --- | --- | --- |
| `activity` | — | Updated `Progress`; records a meaningful practice day for the streak |
| `settings` | `settings` (`level`, `speechLevel`, `strict`) | Updated `Progress` |
| `review` | `id`, `remembered` | Updated `Progress` |
| `add-cards` | `cards`, `source?` | Updated `Progress` |
| `edit-card` | `id`, `card` | Updated `Progress` |
| `add-piece` | `korean` | Updated `Progress` |
| `finish-session` | `record` | Updated `Progress`; saves the session and streak |

`Progress`, `Stage`, `Block`, `Lesson`, `RoleplayReply`, and `Summary` shapes are defined in [`lib/types.ts`](lib/types.ts).
