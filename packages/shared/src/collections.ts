/** Root collection that owns every family-scoped document. */
export const FAMILIES = 'families';

/** Subcollections under families/{familyId}. */
export const FAMILY_COLLECTIONS = {
  kids: 'kids',
  tasks: 'tasks',
  days: 'days',
  events: 'events',
  videos: 'videos',
  members: 'members',
  /** Team Quest progress, one doc per kid (TASK-013). */
  gameProgress: 'gameProgress',
  /** Team Quest host voice, one manifest per voice id (TASK-020). Written by functions only. */
  gameVoices: 'gameVoices',
  /** The Team Quest turn running on a TV, doc `game` (TASK-021). */
  live: 'live',
  /** Parent/function-only docs the TV must not read (e.g. the secret iCal URL). */
  private: 'private',
} as const;

export type FamilyCollection = (typeof FAMILY_COLLECTIONS)[keyof typeof FAMILY_COLLECTIONS];

/** Doc id of the running game under families/{familyId}/live. */
export const LIVE_GAME_ID = 'game';

/** Doc id of the calendar settings under families/{familyId}/private. */
export const PRIVATE_CALENDAR_ID = 'calendar';
/** Doc id of today's voice answer count under families/{familyId}/private (TASK-023). */
export const PRIVATE_VOICE_USAGE_ID = 'voiceUsage';

/** The only top-level collections besides `families` (see docs/SPEC.md). */
export const DEVICES = 'devices';
export const PAIRING_CODES = 'pairingCodes';
export const CONTENT = 'content';
/** TaskTracker (TASK-022): Daniel's private board, doc `board`. Written only by tracker:sync. */
export const TRACKER = 'tracker';
export const TRACKER_BOARD_ID = 'board';

export const PAIRING_CODE_LENGTH = 6;
/** Pairing code characters: no 0, O, 1, I or L, so a code read off the TV can't be mistyped. */
export const PAIRING_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const PAIRING_CODE_TTL_MS = 10 * 60 * 1000;
export const CALENDAR_SYNC_DAYS = 30;
/** Upper bound for days/{id}.minutesWatched, also enforced in firestore.rules. */
export const MAX_MINUTES_PER_DAY = 1440;
/** Team Quest: the most rounds a parent can allow per day (firestore.rules validFamily). */
export const MAX_GAME_ROUNDS_PER_DAY = 5;
/** Team Quest when settings.game is missing: on, 2 rounds a day. */
export const DEFAULT_GAME_ROUNDS_PER_DAY = 2;
/** Rules caps for days.gameRounds and gameProgress (firestore.rules). */
export const MAX_DAY_GAME_ROUNDS = 50;
export const MAX_GAME_SKILLS = 30;
export const MAX_GAME_ROUNDS_TOTAL = 100000;

/**
 * Icon keys a task can use (docs/design/DESIGN.md icon set). The TV draws each one and
 * falls back to a star for anything else; admin shows them in its picker.
 */
export const TASK_ICONS = [
  'potty',
  'dress',
  'breakfast',
  'teeth',
  'hair',
  'shoes',
  'backpack',
  'raincoat',
  'boots',
  'hat',
] as const;
export type TaskIcon = (typeof TASK_ICONS)[number];

/** Task icons with a built-in voice prompt on the TV (apps/tv/src/assets/audio/prompt-*.m4a). */
export const VOICE_ICONS: readonly TaskIcon[] = ['potty', 'dress', 'breakfast', 'teeth'];

/** Region of Firestore (permanent) and of every Cloud Function. */
export const FUNCTIONS_REGION = 'northamerica-northeast1';

// Kid colours and buddy shapes live in brand.ts (KID_COLORS, BUDDY_SHAPES).
