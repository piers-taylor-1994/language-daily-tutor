import { promises as fs } from 'fs';
import path from 'path';

export const PATCH_NOTES = {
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
    },
    {
      heading: 'Improvements',
      items: [
        'Challenge mode is now visible right on the home screen instead of being tucked into Practice preferences.',
        'Roleplay replies are more reliable: extra text from the AI no longer breaks a reply, and a failed reply no longer uses up a turn — your message is put back so you can retry.',
        'Added patch notes so you can see what changed after each update.',
      ],
    },
  ],
};

type PatchNotesFile = { seenVersion?: string };

const DATA_DIR = path.join(process.cwd(), 'data');
const NOTES_FILE = path.join(DATA_DIR, 'patch-notes.json');

async function readSeenVersion(): Promise<string | null> {
  try {
    const raw = JSON.parse(await fs.readFile(NOTES_FILE, 'utf8'));
    return typeof raw?.seenVersion === 'string' ? raw.seenVersion : null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' || error instanceof SyntaxError) return null;
    throw error;
  }
}

export async function getPatchNotes() {
  const seenVersion = await readSeenVersion();
  return { ...PATCH_NOTES, unseen: seenVersion !== PATCH_NOTES.version };
}

export async function markPatchNotesSeen() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const data: PatchNotesFile = { seenVersion: PATCH_NOTES.version };
  await fs.writeFile(NOTES_FILE, `${JSON.stringify(data, null, 2)}\n`);
  return PATCH_NOTES.version;
}
