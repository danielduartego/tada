/**
 * Firestore document shapes (docs/SPEC.md "Architecture and data model").
 * Timestamps are typed as `TimestampLike` so the same types work with the web SDK
 * and firebase-admin. Ids are the document ids, never stored in the document.
 */
import type { TaskIcon } from './collections';
import type { Question } from './game/questions';

export interface TimestampLike {
  seconds: number;
  nanoseconds: number;
  toMillis(): number;
}

export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
/** Local time of day in the family's timezone, "HH:mm". */
export type TimeOfDay = string;
/** Calendar date, "yyyy-mm-dd". */
export type DateKey = string;
/** "both": cartoons unlock when every kid is done. "perKid": when any kid is done. */
export type UnlockRule = 'perKid' | 'both';
export type AgeKey = '3y' | '4y' | '5y';
export type MemberRole = 'owner' | 'parent';
export type CartoonOverride = 'unlocked' | 'locked';

// ---------- families/{familyId} ----------

export interface FamilySettings {
  /** Leave-the-house time per weekday; a missing day has no countdown. */
  leaveTimes: Partial<Record<Weekday, TimeOfDay>>;
  /**
   * Where the family goes at leave time, per weekday, e.g. { mon: 'School' }. Shown on the
   * countdown and Time to go. Older docs may have a single `destination` string instead
   * (see `destinationFor` in the TV).
   */
  destinations?: Partial<Record<Weekday, string>>;
  morningWindow: { start: TimeOfDay; end: TimeOfDay };
  cartoonMinutes: number;
  unlockRule: UnlockRule;
  /** Team Quest; missing = on, 2 rounds a day (gameSettings in game/settings.ts). */
  game?: GameSettings;
  /** Team Quest's host voice (ElevenLabs, TASK-020). Missing = the built-in clips. */
  gameVoice?: GameVoiceSettings;
}

export interface GameVoiceSettings {
  /** An ElevenLabs voice id. */
  voiceId: string;
  /** What the parent calls it ("Narrator"), optional. */
  name?: string;
}

/** families/{fid}/gameVoices/{voiceId}: the generated lines (written by functions only). */
export interface GameVoiceManifest {
  voiceId: string;
  /** Line key → Storage download URL. */
  lines: Record<string, string>;
  /** Lines in the catalogue when it was last made. */
  total: number;
  status: 'making' | 'ready' | 'error';
  /** Characters sent to ElevenLabs for this voice, all runs. */
  chars: number;
  error?: string;
}

/**
 * A phone's spoken answer (TASK-021), written by answerByVoice onto the live game doc: the
 * card it named, or `notUnderstood`. The TV acts on it once (by `id`) during `turnId`.
 */
export interface VoiceAnswer {
  id: string;
  turnId: string;
  /** `dailyLimit`: today's voice answers are used up (TASK-023); the TV says to use the remote. */
  option: number | 'notUnderstood' | 'dailyLimit';
  /** What Speech to Text heard; gone when the next turn or the round ends. */
  transcript: string;
  at: TimestampLike;
}

/**
 * families/{fid}/live/game: the Team Quest turn on the TV right now (TASK-021), so the
 * phone's Talk page can show it and answerByVoice can match against it. The TV writes it
 * (a whole new doc each turn, which clears `voiceAnswer`); only parents and functions write
 * `voiceAnswer`.
 */
export interface LiveGame {
  active: boolean;
  /** Changes every turn (a wrong pick keeps it: the same kid tries again). */
  turnId: string;
  kidId: string;
  kidName: string;
  /** The question on screen ("Find the number five!"). */
  title: string;
  question: Question;
  /** Cards picked wrong this turn (out of play). */
  removed: number[];
  updatedAt: TimestampLike;
  voiceAnswer?: VoiceAnswer;
  /**
   * How the TV judged the last voice answer (TASK-023), for the phone's "Right!" or
   * "Try again". The TV writes it, and carries it into the next turn's doc.
   */
  voiceResult?: VoiceResult;
}

export interface VoiceResult {
  /** The VoiceAnswer id it judges. */
  answerId: string;
  right: boolean;
}

export interface GameSettings {
  enabled: boolean;
  /** 1 to MAX_GAME_ROUNDS_PER_DAY. */
  roundsPerDay: number;
}

export interface Family {
  name: string;
  /** IANA zone, e.g. "America/Vancouver". Decides which day "today" is. */
  timezone: string;
  /** Set in admin (Location). null until then; weather needs it. */
  location: { lat: number; lon: number; label?: string } | null;
  settings: FamilySettings;
}

// ---------- families/{familyId}/kids/{kidId} ----------

/** A kid's buddy (docs/design/rebrand/Brand.dc.html): the shape drawn in their colour. */
export type BuddyShape = 'arch' | 'squircle' | 'triangle' | 'flower';

export interface Kid {
  name: string;
  birthday: DateKey;
  /** Storage URL or built-in avatar key (unused since the buddies; kept for old docs). */
  avatar: string;
  /** One of KID_COLORS (Tomato, Lagoon, Grape, Honey). */
  color: string;
  /** Their buddy shape; the face shows today's progress. */
  buddy: BuddyShape;
  order: number;
  /**
   * Team Quest says the kid's name with this clip (TASK-018): a Storage download URL at
   * kidNameAudioPath. Made by the kidNameVoice function, or a parent's recording.
   */
  nameAudioUrl?: string;
  /** Who made the clip: 'auto' (Text-to-Speech) or 'parent' (a recording always wins). */
  nameAudioBy?: NameAudioBy;
  /** The name the automatic clip says; a rename makes a new one. */
  nameAudioFor?: string;
  /** The voice that made the automatic clip: an ElevenLabs voice id, or 'google' (TASK-020). */
  nameAudioVoice?: string;
}

export type NameAudioBy = 'auto' | 'parent';

// ---------- families/{familyId}/tasks/{taskId} ----------

export interface Task {
  label: string;
  icon: TaskIcon;
  /** A parent's recorded clip (Storage download URL of families/{fid}/audio/{taskId});
   * the TV plays it first, else the built-in prompt for the icon. */
  audioUrl?: string;
  /** Length of that clip in seconds (shown in the admin: "Your voice, 3 s"). */
  audioSeconds?: number;
  order: number;
  active: boolean;
}

// ---------- families/{familyId}/days/{yyyy-mm-dd} ----------

export interface KidDayProgress {
  /** taskId -> when a parent marked it done. */
  completed: Record<string, TimestampLike>;
}

export interface Day {
  /** kidId -> progress. */
  kids: Record<string, KidDayProgress>;
  /** Parent-mode override; when absent the unlock rule decides. */
  cartoonOverride?: CartoonOverride;
  cartoonUnlockedAt?: TimestampLike;
  minutesWatched: number;
  /** Today's cartoon mix (video doc ids), set once by the first TV to press Watch. */
  playlist?: string[];
  /** Video doc ids watched for at least 30 s today (append only, at most 50). */
  played?: string[];
  /** Team Quest rounds finished today (0 to 50). */
  gameRounds?: number;
  updatedAt?: TimestampLike;
}

/** The only fields a TV may write on days/{today} (mirrors firestore.rules). */
export const TV_DAY_FIELDS = [
  'kids',
  'cartoonOverride',
  'cartoonUnlockedAt',
  'minutesWatched',
  'playlist',
  'played',
  'gameRounds',
  'updatedAt',
] as const satisfies readonly (keyof Day)[];

// ---------- families/{familyId}/events/{eventId} (written by syncKidsCalendar) ----------

export interface CalendarEvent {
  title: string;
  /** All-day events start at midnight in the family's effective time zone. */
  start: TimestampLike;
  /** Exclusive; for all-day events, midnight after the last day. */
  end: TimestampLike;
  allDay: boolean;
  /** Kids whose name appears in the title; empty means everyone. */
  kidIds: string[];
  /** Icon key picked by keyword (`star` when none matches). */
  icon: string;
}

// ---------- families/{familyId}/videos/{videoId} ----------

export interface Video {
  youtubeId: string;
  title: string;
  order: number;
  /**
   * Set when this video can't play on the TV (TASK-026): a TV's YouTube error (2, 100,
   * 101, 150) or the admin's Check videos. Sessions leave it out; the admin shows a warning.
   * Parents clear it (a passing check deletes it).
   */
  tvError?: VideoError;
}

export interface VideoError {
  /** YouTube's error code; 0 = the admin's check found the video gone (oEmbed 404). */
  code: number;
  at: TimestampLike;
  /** Who found it. */
  by?: 'tv' | 'check';
}

// ---------- families/{familyId}/members/{uid} ----------

export interface Member {
  /** Same as the doc id; stored so a parent can find their family with a collection-group query. */
  uid: string;
  role: MemberRole;
  email?: string;
  displayName?: string;
}

// ---------- families/{familyId}/private/calendar ----------

/** Kept out of the family doc so TVs can't read the secret iCal address. */
export interface PrivateCalendar {
  /** The Kids calendar's secret iCal address (GOOGLE_ICAL_URL). Parents write only this. */
  icalUrl?: string;
  /** Written by the sync function. */
  lastSyncAt?: TimestampLike;
  /** The last sync's error, or absent after a good sync. */
  lastSyncError?: string;
  /** Events written by the last good sync (the next 30 days). */
  lastSyncCount?: number;
}

// ---------- devices/{deviceId} ----------

export interface Device {
  /** null once unlinked. */
  familyId: string | null;
  name: string;
  pairedAt?: TimestampLike;
  lastSeenAt?: TimestampLike;
  /** The TV's cartoon player needed > 3 stall recoveries in 5 minutes (TASK-027). */
  lastSlowAt?: TimestampLike;
  /** A cartoon session played ≥ 5 min without that (at most once a day, TASK-027). */
  lastSmoothAt?: TimestampLike;
  /** SHA-256 (hex) of the TV's deviceSecret. Written only by functions. */
  secretHash: string;
}

/** Custom claims on a TV's auth token (issued by tvSession). */
export interface TvClaims {
  role: 'tv';
  deviceId: string;
  /** Family at the time the token was issued. Rules check devices/{deviceId}.familyId instead. */
  familyId?: string;
}

// ---------- pairingCodes/{code} ----------

export interface PairingCode {
  deviceId: string;
  /** SHA-256 (hex) of the TV's deviceSecret, copied onto the device when claimed. */
  secretHash: string;
  /** Also the Firestore TTL field, so abandoned codes get deleted. */
  expiresAt: TimestampLike;
}

// ---------- content/development/ages/{ageKey} ----------

/** CDC "Learn the Signs. Act Early." milestone areas (our own wording of the content). */
export type DevelopmentArea = 'social' | 'language' | 'thinking' | 'movement';
export type DevelopmentKind = 'tip' | 'activity';

/** One Growing Up item: a short tip or activity for parents, with an icon for the kids. */
export interface DevelopmentItem {
  /** Stable and unique across all ages, e.g. "4y-language-rhymes". */
  id: string;
  area: DevelopmentArea;
  kind: DevelopmentKind;
  title: string;
  /** At most 2 sentences. */
  body: string;
  /** A key of ICONS in @tada/shared. */
  icon: string;
}

export interface DevelopmentContent {
  items: DevelopmentItem[];
}

/** Document type for each family subcollection, for typed converters. */
// ---------- families/{familyId}/gameProgress/{kidId} (Team Quest, TASK-013) ----------

/** As saved. Read it through readProgress (game/progress.ts), which cleans anything. */
export interface GameProgressDoc {
  /** skillId -> progress. The rules only cap the size; the client validates inside. */
  skills: Record<
    string,
    { level: number; streak: number; asked: number; right: number; lastAt: number }
  >;
  /** Rounds this kid has finished, all time. */
  rounds: number;
  updatedAt?: TimestampLike;
}

export interface FamilyDocAt {
  kids: Kid;
  tasks: Task;
  days: Day;
  events: CalendarEvent;
  videos: Video;
  members: Member;
  private: PrivateCalendar;
  gameProgress: GameProgressDoc;
}
