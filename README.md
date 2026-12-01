# Korean Daily Tutor

A short daily Korean session with an AI teacher:

1. **Review** (about 3 min): spaced-repetition cards from past sessions.
2. **Mini-lesson** (about 5 min): one new pattern, explained, then four drills.
3. **Roleplay** (about 7 min): a scenario with a character, with speech in and out.
4. **Feedback** (about 2 min): what went well, what to fix, and one thing to remember.

## Setup

```bash
npm install
cp .env.local.example .env.local   # if .env.local is missing
```

Open `.env.local` and set your key:

```
OPENAI_API_KEY=sk-...
```

Then start the app:

```bash
npm run dev
```

Open http://localhost:3000.

## Notes

- The OpenAI key is only read by the Next.js route handlers in `app/api/`. It is never sent to the browser.
- Progress (deck, streak, session history, settings) is saved to `data/progress.json`. The folder is created on first use and is git-ignored.
- Speech input (microphone) works best in Chrome or Edge. Speech output (replies read aloud) works in most browsers.
- Use the Level and Speech level settings on the home screen to change how the teacher talks. Polite (존댓말) suits someone you are still getting to know. Casual (반말) suits close partners.

## Layout

- `app/page.tsx`: session flow and state.
- `components/`: one component per phase, plus speech buttons and the home screen.
- `app/api/lesson|roleplay|summary/route.ts`: prompts to the model, returning JSON.
- `app/api/progress/route.ts`: deck, reviews, sessions, and settings.
- `lib/srs.ts`: review scheduling (Leitner-style boxes, 1 to 30 day intervals).
- `lib/prompts.ts`, `lib/scenarios.ts`: teacher persona and roleplay scenarios.

The model is `gpt-4o-mini`, set in `lib/openai.ts`.
