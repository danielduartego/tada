import {
  CONTENT,
  DEVICES,
  FAMILIES,
  FAMILY_COLLECTIONS,
  PAIRING_CODES,
  LIVE_GAME_ID,
  PRIVATE_CALENDAR_ID,
  PRIVATE_VOICE_USAGE_ID,
  TRACKER,
  TRACKER_BOARD_ID,
} from './collections';
import type { AgeKey } from './types';

/**
 * Firestore path builders. Every family-owned path starts with families/{familyId};
 * build paths only through these helpers.
 */

function seg(value: string, name: string): string {
  if (!value || value.includes('/')) throw new Error(`Invalid ${name}: "${value}"`);
  return value;
}

export const familyDoc = (familyId: string) => `${FAMILIES}/${seg(familyId, 'familyId')}`;

const sub = (familyId: string, col: string) => `${familyDoc(familyId)}/${col}`;
const subDoc = (familyId: string, col: string, id: string, name: string) =>
  `${sub(familyId, col)}/${seg(id, name)}`;

export const kidsCol = (familyId: string) => sub(familyId, FAMILY_COLLECTIONS.kids);
export const kidDoc = (familyId: string, kidId: string) =>
  subDoc(familyId, FAMILY_COLLECTIONS.kids, kidId, 'kidId');

export const tasksCol = (familyId: string) => sub(familyId, FAMILY_COLLECTIONS.tasks);
export const taskDoc = (familyId: string, taskId: string) =>
  subDoc(familyId, FAMILY_COLLECTIONS.tasks, taskId, 'taskId');

/**
 * Cloud Storage (not Firestore): a task's recorded voice clip. Storage rules let the
 * family's parents write it and its TVs read it.
 */
export const taskAudioPath = (familyId: string, taskId: string) =>
  `${familyDoc(familyId)}/audio/${seg(taskId, 'taskId')}`;

/**
 * Cloud Storage: a kid's name clip for Team Quest (TASK-018), made by the kidNameVoice
 * function with Text-to-Speech or recorded by a parent (one file; a recording replaces it).
 */
export const kidNameAudioPath = (familyId: string, kidId: string) =>
  `${familyDoc(familyId)}/audio/kids/${seg(kidId, 'kidId')}-name`;

export const daysCol = (familyId: string) => sub(familyId, FAMILY_COLLECTIONS.days);
/** `ymd` is the family-local date, yyyy-mm-dd. */
export const dayDoc = (familyId: string, ymd: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) throw new Error(`Invalid day key: "${ymd}"`);
  return `${daysCol(familyId)}/${ymd}`;
};

export const eventsCol = (familyId: string) => sub(familyId, FAMILY_COLLECTIONS.events);
export const eventDoc = (familyId: string, eventId: string) =>
  subDoc(familyId, FAMILY_COLLECTIONS.events, eventId, 'eventId');

export const videosCol = (familyId: string) => sub(familyId, FAMILY_COLLECTIONS.videos);
export const videoDoc = (familyId: string, videoId: string) =>
  subDoc(familyId, FAMILY_COLLECTIONS.videos, videoId, 'videoId');

export const gameProgressCol = (familyId: string) => sub(familyId, FAMILY_COLLECTIONS.gameProgress);
/** One doc per kid: families/{fid}/gameProgress/{kidId}. */
export const gameProgressDoc = (familyId: string, kidId: string) =>
  subDoc(familyId, FAMILY_COLLECTIONS.gameProgress, kidId, 'kidId');

/** The manifest of a family's generated game lines for one ElevenLabs voice (TASK-020). */
export const gameVoiceDoc = (familyId: string, voiceId: string) =>
  subDoc(familyId, FAMILY_COLLECTIONS.gameVoices, voiceId, 'voiceId');

/** Cloud Storage: one generated game line, families/{fid}/audio/game/{voiceId}/{lineKey}.mp3. */
export const gameVoiceAudioPath = (familyId: string, voiceId: string, lineKey: string) =>
  `${familyDoc(familyId)}/audio/game/${seg(voiceId, 'voiceId')}/${seg(lineKey, 'lineKey')}.mp3`;

/** The Team Quest turn on the TV right now (TASK-021). */
export const liveGameDoc = (familyId: string) =>
  subDoc(familyId, FAMILY_COLLECTIONS.live, LIVE_GAME_ID, 'docId');

export const membersCol = (familyId: string) => sub(familyId, FAMILY_COLLECTIONS.members);
export const memberDoc = (familyId: string, uid: string) =>
  subDoc(familyId, FAMILY_COLLECTIONS.members, uid, 'uid');

export const privateCalendarDoc = (familyId: string) =>
  `${sub(familyId, FAMILY_COLLECTIONS.private)}/${PRIVATE_CALENDAR_ID}`;

/** Today's voice answers count (TASK-023), written only by answerByVoice. */
export const voiceUsageDoc = (familyId: string) =>
  `${sub(familyId, FAMILY_COLLECTIONS.private)}/${PRIVATE_VOICE_USAGE_ID}`;

// Top-level, not family-owned.
export const deviceDoc = (deviceId: string) => `${DEVICES}/${seg(deviceId, 'deviceId')}`;
export const pairingCodeDoc = (code: string) => `${PAIRING_CODES}/${seg(code, 'code')}`;

/** Shared, read-only development tips (spec's content/development/{ageKey}, made a doc path). */
export const developmentContentDoc = (ageKey: AgeKey) => `${CONTENT}/development/ages/${ageKey}`;

/** TaskTracker's board (TASK-022): tracker/board. */
export const trackerBoardDoc = () => `${TRACKER}/${TRACKER_BOARD_ID}`;

/** Trust metrics (TASK-033): tracker/metrics, and a weekly snapshot tracker/metrics-YYYY-WW. */
export const trackerMetricsDoc = () => `${TRACKER}/metrics`;
export const trackerMetricsWeekDoc = (week: string) => {
  if (!/^\d{4}-\d{2}$/.test(week)) throw new Error(`Not a week (YYYY-WW): ${week}`);
  return `${TRACKER}/metrics-${week}`;
};
