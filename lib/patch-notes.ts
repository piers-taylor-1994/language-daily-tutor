import { promises as fs } from 'fs';
import path from 'path';

export type PatchNotePreviewId = 'practice-set' | 'challenge-mode' | 'speech-playback' | 'voice-picker' | 'speech-speed' | 'next-pathways' | 'patch-notes-preview' | 'roleplay-sprite' | 'roleplay-moods' | 'app-icon-buttons' | 'checkpoints' | 'translation-drills' | 'settings-menu' | 'learner-sprite';

export type PatchNoteSection = {
  heading: string;
  items: string[];
  preview?: PatchNotePreviewId;
};

export type PatchNoteRelease = {
  version: string;
  title: string;
  sections: PatchNoteSection[];
};

export const PATCH_RELEASES: PatchNoteRelease[] = [
  {
    version: 'v2.1.1',
    title: 'Practice sets, a more visible challenge mode, and smoother roleplay.',
    sections: [
      {
        heading: 'New: practice sets',
        items: [
          'Pick 1–6 saved words or learned phrases in My library → Practice set, or tick learned phrases directly in My learning path.',
          'Each item gets multiple-choice, writing, and build drills for multi-word phrases. Missed items come back in a new round until you get them right on the first try.',
          'Practice counts toward your daily streak, but does not award XP or change your path.',
        ],
        preview: 'practice-set',
      },
      {
        heading: 'Improvements',
        items: [
          'Challenge mode is now visible right on the home screen instead of being tucked into Practice preferences.',
          'Roleplay replies are more reliable: extra text from the AI no longer breaks a reply, and a failed reply no longer uses up a turn — your message is put back so you can retry.',
          'Added patch notes so you can see what changed after each update.',
        ],
        preview: 'challenge-mode',
      },
    ],
  },
  {
    version: 'v2.1.2',
    title: 'Speech playback now uses your browser’s voices.',
    sections: [
      {
        heading: 'Change',
        items: [
          'Pronunciation playback uses built-in browser speech voices, so speech starts immediately without calling an audio service.',
        ],
        preview: 'speech-playback',
      },
    ],
  },
  {
    version: 'v2.1.3',
    title: 'Choose and preview your playback voice from the toolbar.',
    sections: [
      {
        heading: 'New',
        items: [
          'Open the Voice button next to AI to pick a male or female browser voice for your language at any point during practice.',
          'Picking a voice plays a quick greeting preview so you can hear it before continuing.',
          'Your voice choice is saved with your language settings.',
        ],
        preview: 'voice-picker',
      },
    ],
  },
  {
    version: 'v2.1.4',
    title: 'Visual previews in patch notes and a cleaner voice picker.',
    sections: [
      {
        heading: 'Voice picker',
        items: [
          'The voice picker now lists only the voices your browser actually provides.',
        ],
        preview: 'voice-picker',
      },
    ],
  },
  {
    version: 'v2.1.5',
    title: 'Your chosen playback voice now applies in roleplay too.',
    sections: [
      {
        heading: 'Fix',
        items: [
          'Roleplay replies now use the voice you picked for your language instead of falling back to a default voice.',
        ],
      },
    ],
  },
  {
    version: 'v2.1.6',
    title: 'Cleaner roleplay replies for Mandarin and other non-Latin languages.',
    sections: [
      {
        heading: 'Fix',
        items: [
          'Roleplay replies no longer repeat pinyin or translations inside the target-language bubble.',
          'The English line now shows a full translation instead of word pairs like “apple = 苹果”.',
          'Malformed roleplay replies are cleaned up or retried automatically before they reach the chat.',
        ],
      },
    ],
  },
  {
    version: 'v2.2.0',
    title: 'Set your playback speed from the voice picker.',
    sections: [
      {
        heading: 'New',
        items: [
          'Open the Voice button next to AI to adjust playback speed with a slider, from slower to faster.',
          'Release the slider to hear a preview at the new speed.',
          'Your speed is saved with each language and applies to spoken replies and roleplay.',
        ],
        preview: 'speech-speed',
      },
    ],
  },
  {
    version: 'v2.3.0',
    title: 'Choose your next pathway when you finish a route.',
    sections: [
      {
        heading: 'New: personalized next pathways',
        items: [
          'Finish every lesson in a route to get three new pathway ideas tailored to your language, course history, and recent practice.',
          'Preview the units and example lessons, ask for a theme, or build a fresh set of ideas before choosing your next route.',
          'Your new route builds on what you know. Reviews and puzzle practice remain available after finishing a route.',
        ],
        preview: 'next-pathways',
      },
    ],
  },
  {
    version: 'v2.3.1',
    title: 'Pathway ideas recover from incomplete AI drafts.',
    sections: [
      {
        heading: 'Improvement',
        items: [
          'If a generated pathway is missing blocks or unit details, the tutor now asks for a corrected set before showing an error.',
        ],
      },
    ],
  },
  {
    version: 'v2.4.0',
    title: 'Meet the speaking sprite in roleplay.',
    sections: [
      {
        heading: 'Roleplay sprites',
        items: [
          'Tutor replies now have a small pixel sprite with Unicode hat art matched to your language.',
          'The sprite moves and cycles its mouth while a reply is spoken, including when you replay a tutor line.',
        ],
        preview: 'roleplay-sprite',
      },
    ],
  },
  {
    version: 'v2.4.1',
    title: 'Roleplay sprites now react with five moods.',
    sections: [
      {
        heading: 'New: expressive roleplay sprites',
        items: [
          'The tutor sprite now shows a happy, sad, angry, confused, or neutral expression based on how your message came across.',
          'The sprite stays vertically centered beside every tutor reply, including longer messages.',
        ],
        preview: 'roleplay-moods',
      },
    ],
  },
  {
    version: 'v2.4.2',
    title: 'More natural roleplay conversations and straighter sprites.',
    sections: [
      {
        heading: 'Roleplay',
        items: [
          'The tutor now follows your latest message more closely, including what you like or dislike, instead of changing the subject or repeating an earlier question.',
          'If a tutor reply repeats a line from earlier in the conversation, it is regenerated once with a reminder to move the conversation forward.',
          'The practiced pattern is now treated as optional vocabulary rather than a topic, so conversations can move on naturally.',
        ],
      },
      {
        heading: 'Sprite alignment',
        items: [
          'Roleplay sprite faces now use a fixed-width grid and single-width characters, so both sides of the face line up across every mood and while speaking.',
        ],
        preview: 'roleplay-sprite',
      },
    ],
  },
  {
    version: 'v2.4.3',
    title: 'A sprite app icon, clearer buttons, and an up-to-date dev server.',
    sections: [
      {
        heading: 'App icon and buttons',
        items: [
          'The browser tab now shows the pixel roleplay sprite as the app icon.',
          'Text-style actions such as Back to app, Cancel, Clear, and Repeat lesson are now bordered buttons that match the rest of the toolbar.',
        ],
        preview: 'app-icon-buttons',
      },
      {
        heading: 'Launch with the latest code',
        items: [
          'npm run dev now runs git pull before launching the development server, so everyone gets the newest code.',
        ],
      },
    ],
  },
  {
    version: 'v2.5.0',
    title: 'Checkpoints test whether saved words and phrases really stick.',
    sections: [
      {
        heading: 'New: hard-recall checkpoints',
        items: [
          'After 3 completed lessons, Home replaces today\'s practice section with a 10-question hard-recall checkpoint. Existing learners with saved progress get one right away.',
          'Missed answers can trigger up to 4 related follow-ups from the same lesson batch, so weak areas get a closer look without changing your 10-question baseline score.',
          'Answers stay hidden until the checkpoint ends, then you see your baseline and follow-up scores, possible shaky batches, and missed items.',
          'Choose an XP-free catch-up practice set for missed items. Skip for a day, 3 days, or a week to bring back the usual today\'s lesson until then.',
          'Change how often checkpoints appear from the 🎯 button beside Voice. Only completed normal lessons count toward the next checkpoint.',
        ],
        preview: 'checkpoints',
      },
    ],
  },
  {
    version: 'v2.6.0',
    title: 'Translate and listen drills in every lesson.',
    sections: [
      {
        heading: 'New: translation levels',
        items: [
          'Every lesson now ends with two extra levels built around the lesson’s new word or phrase in a sentence.',
          'Translate shows the sentence in your language and asks you to type its English meaning.',
          'Listen plays the sentence aloud with no subtitles. Replay it as often as you like, or press Show subtitles for the target-language sentence if you need help.',
          'Both levels use the same kind tutor checking as typed answers, so natural English translations are accepted.',
        ],
        preview: 'translation-drills',
      },
    ],
  },
  {
    version: 'v2.7.0',
    title: 'A tidier toolbar with one settings menu.',
    sections: [
      {
        heading: 'New: settings menu',
        items: [
          'There is now a single ⚙️ settings button that stores all your preferences.',
          'Voice, checkpoints, theme, and sound now live inside Settings, organized behind vertical tabs.',
          'Settings opens to the last section you used, with keyboard-friendly tab navigation and the usual Escape or backdrop close.',
        ],
        preview: 'settings-menu',
      },
    ],
  },
  {
    version: 'v3.0.0',
    title: 'Your own learner sprite and voice in roleplay.',
    sections: [
      {
        heading: 'New: learner sprite',
        items: [
          'Open Settings → Sprite to design how you appear in roleplay. Pick hair, eyes, ears, eyebrows, nose, headwear, eyewear, skin tone, hair color, and expression.',
          'Your look is saved once and shared across every language. Headwear unlocks as you level up, and your language’s traditional hat becomes available at level 80.',
          'Hat colours apply only to colorable headwear. Close-fitting hats tuck hair underneath, while headsets and bandanas leave it visible.',
        ],
        preview: 'learner-sprite',
      },
      {
        heading: 'New: speak your roleplay replies',
        items: [
          'Turn on “Speak my replies” in Settings → Sprite to hear your exact typed or spoken line in your learner voice before the tutor answers.',
          'Choose a separate learner voice and speed for each language in Settings → Sprite. Learner speech is saved per language and stays independent from tutor playback.',
          'The “Read replies aloud” tutor autoplay toggle now lives in Settings → Voice, keeping the roleplay screen clean.',
          'Settings now remembers the last section you opened across page refreshes.',
          'Your reply appears instantly and is spoken first; the tutor reply is fetched in parallel but stays hidden until one second after your speech ends, then appears and is read aloud if enabled.',
          'Replay any learner or tutor message from its bubble.',
        ],
      },
      {
        heading: 'Fixes',
        items: [
          'Korean particle lessons now accept both forms of object and topic markers (을/를, 은/는), so lessons for 를 and 는 generate reliably.',
        ],
      },
    ],
  },
  {
    version: 'v3.0.1',
    title: 'New courses arrive with their lessons prepared.',
    sections: [
      {
        heading: 'Course previews and preparation',
        items: [
          'After placement, your first route gets a complete set of lessons prepared before you begin.',
          'When you finish a route, each new pathway now includes a few compact lesson examples. Choose the pathway you like, and its full set of lessons is prepared around that theme and progression.',
          'Prepared lessons are saved with the route, so they are ready as you move through the course.',
        ],
        preview: 'next-pathways',
      },
    ],
  },
];

export const PATCH_NOTES = PATCH_RELEASES[PATCH_RELEASES.length - 1];

type PatchNotesFile = { seenVersion?: string; seenVersions?: string[] };

const DATA_DIR = path.join(process.cwd(), 'data');
const NOTES_FILE = path.join(DATA_DIR, 'patch-notes.json');

async function readSeenVersions(): Promise<string[]> {
  try {
    const raw = JSON.parse(await fs.readFile(NOTES_FILE, 'utf8')) as PatchNotesFile;
    if (Array.isArray(raw?.seenVersions)) {
      return raw.seenVersions.filter((version): version is string => typeof version === 'string');
    }
    // Migrate the old single-version record.
    return typeof raw?.seenVersion === 'string' ? [raw.seenVersion] : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' || error instanceof SyntaxError) return [];
    throw error;
  }
}

export async function getPatchNotes() {
  const seen = new Set(await readSeenVersions());
  // Seeing a release implies all earlier releases were already seen.
  const latestSeenIndex = PATCH_RELEASES.reduce(
    (latest, release, index) => (seen.has(release.version) ? index : latest),
    -1,
  );
  const releases = PATCH_RELEASES.slice(latestSeenIndex + 1);
  return { releases, unseen: releases.length > 0 };
}

export async function markPatchNotesSeen(versions?: string[]) {
  const seen = new Set(await readSeenVersions());
  const requested = versions?.length
    ? versions
    : PATCH_RELEASES.map((release) => release.version);
  const known = new Set(PATCH_RELEASES.map((release) => release.version));
  for (const version of requested) {
    if (known.has(version)) seen.add(version);
  }
  const ordered = PATCH_RELEASES.map((release) => release.version).filter((version) => seen.has(version));
  await fs.mkdir(DATA_DIR, { recursive: true });
  const data: PatchNotesFile = { seenVersions: ordered };
  await fs.writeFile(NOTES_FILE, `${JSON.stringify(data, null, 2)}\n`);
  return ordered;
}
