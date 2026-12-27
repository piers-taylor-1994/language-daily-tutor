# Language Daily Tutor

A short daily language session with an AI teacher:

1. **Review** (about 3 min): spaced-repetition cards from past sessions.
2. **Mini-lesson** (about 5 min): one new pattern, explained, then four drills.
3. **Roleplay** (about 7 min): a scenario with a character, with speech in and out.
4. **Feedback** (about 2 min): what went well, what to fix, and one thing to remember.

Korean, Mandarin Chinese, French, and Spanish are enabled out of the box. The language catalog also contains definitions for 16 more languages; set `enabled` to `true` in `lib/language-mapping.json` to offer one in setup. Each language has its own progress and curriculum files.

## Requirements

You need **Git** to clone this repository and **Node.js with npm** to install dependencies and run the app. npm is included with the Node.js installer.

### Install Git

- **macOS:** Install [Xcode Command Line Tools](https://developer.apple.com/xcode/resources/) by running `xcode-select --install` in Terminal, or install Git with [Homebrew](https://git-scm.com/download/mac).
- **Windows:** Download and run the installer from [git-scm.com](https://git-scm.com/download/win).
- **Linux:** Install Git with your distribution's package manager, for example `sudo apt install git` on Ubuntu/Debian or `sudo dnf install git` on Fedora.

### Install Node.js and npm

Install the current LTS version of Node.js from [nodejs.org](https://nodejs.org/). The installer includes npm. Alternatively, use a Node.js version manager such as [nvm](https://github.com/nvm-sh/nvm) (macOS/Linux) or [nvm-windows](https://github.com/coreybutler/nvm-windows) (Windows).

Verify both tools are available by running:

```bash
git --version
node --version
npm --version
```

## Setup

Clone the repository and enter its directory:

```bash
git clone <repository-url>
cd language-daily-tutor
```

Then install the project dependencies:

```bash
npm install
cp .env.local.example .env.local   # if .env.local is missing
```

Open `.env.local` and set your key:

```
OPENAI_API_KEY=sk-...
```

Then pull the latest code and start the app:

```bash
npm run dev
```

`npm run dev` runs `git pull` before starting the development server, so you always have the newest code. Use `npm run build && npm run start` for the production server.

Open http://localhost:3000.

## Notes

- The OpenAI key is only read by the Next.js route handlers in `app/api/`. It is never sent to the browser.
- Progress and generated curriculum are saved per language under `data/languages/<code>/` (`progress.json` and `curriculum.json`). The `data/` folder is created on first use and is git-ignored.
- Older single-language `data/progress.json` and `data/curriculum-<code>.json` files are read and migrated automatically the first time a language is opened. A backup is written beside the old file before migration. Other folders, such as `data_kr/` or `data_ch/`, are deliberately ignored.
- If `data/language.json` is missing, the app infers the active language from `data/languages/<code>/progress.json` (preferring the language with the latest activity) or from legacy `data/progress.json`, then recreates the file. With no data at all, it defaults to Korean in memory and shows Setup without writing a language file.
- Language names, scripts, locales, speech prompts, spelling guidance, writing prompts, and example copy live in `lib/language-mapping.json`. Keep behavior differences there instead of adding language branches to the UI or prompts.
- Starter curricula for enabled languages live in `content/starters/<code>.json`. The original Korean starter remains in `content/curriculum.json`.
- Speech input (microphone) works best in Chrome or Edge. Speech output (replies read aloud) works in most browsers.
- Use the Level and Speech level settings on the home screen to change how the teacher talks.

## Layout

- `app/page.tsx`: session flow and state.
- `components/`: one component per phase, plus speech buttons and the home screen.
- `app/api/lesson|roleplay|summary/route.ts`: prompts to the model, returning JSON.
- `app/api/progress/route.ts`: deck, reviews, sessions, and settings.
- `app/api/curriculum/route.ts`: per-language course path and block editing.
- `lib/languages.ts` and `lib/language-mapping.json`: language catalog and behavior.
- `lib/progress.ts` and `lib/curriculum-file.ts`: per-language persistence and legacy migration.
- `lib/srs.ts`: review scheduling (Leitner-style boxes, 1 to 30 day intervals).
- `lib/ai-prompts.ts`, `lib/scenarios.ts`: teacher persona, prompts, and roleplay scenarios.

The model is `gpt-4o-mini`, set in `lib/openai.ts`.
