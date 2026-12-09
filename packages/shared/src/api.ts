/**
 * Callable Cloud Function names and their request/response shapes, shared by the
 * functions, the TV and admin so the three can't drift apart.
 */
import type { FamilySettings } from './types';

export const CALLABLES = {
  createPairingCode: 'createPairingCode',
  claimPairingCode: 'claimPairingCode',
  tvSession: 'tvSession',
  createFamily: 'createFamily',
  unlinkDevice: 'unlinkDevice',
  syncCalendarNow: 'syncCalendarNow',
  generateGameVoice: 'generateGameVoice',
  previewGameVoice: 'previewGameVoice',
  answerByVoice: 'answerByVoice',
} as const;

/**
 * Parent (the phone's Talk page, TASK-021): a spoken answer for the turn `turnId`. The audio
 * is turned into text and dropped; the card it names goes to the live game doc.
 */
export interface AnswerByVoiceRequest {
  turnId: string;
  /** The recording, base64 (≤ MAX_VOICE_ANSWER_BYTES once decoded). */
  audio: string;
  /** e.g. audio/webm or audio/mp4. */
  mimeType: string;
  /** How long the button was held (logged and counted; TASK-023). */
  seconds?: number;
}
export interface AnswerByVoiceResponse {
  /** What was heard ('' when nothing). */
  heard: string;
  /** The card it named, or null (not understood). */
  option: number | null;
  /** The VoiceAnswer id on the live game, to find the TV's judgement (voiceResult). */
  answerId: string;
}
/** A 10 s clip is far below this. */
export const MAX_VOICE_ANSWER_BYTES = 1_500_000;

/**
 * Parent: make the family's game lines (and kids' names) in settings.gameVoice, one batch
 * per call; call again while `remaining` > 0 (TASK-020).
 */
export type GenerateGameVoiceRequest = Record<string, never>;
export interface GenerateGameVoiceResponse {
  voiceId: string;
  /** Lines in the manifest now, and the catalogue size. */
  made: number;
  total: number;
  /** Jobs (lines and names) still to make. */
  remaining: number;
  /** Characters sent to ElevenLabs in this call. */
  chars: number;
}

/** Parent: a short sample line in `voiceId` (not saved), for the admin's Preview. */
export interface PreviewGameVoiceRequest {
  voiceId: string;
}
export interface PreviewGameVoiceResponse {
  /** MP3, base64. */
  audio: string;
  text: string;
}

/** A TV's identity, generated once on the device and kept in its storage. */
export interface DeviceCredentials {
  deviceId: string;
  /** 128-bit random, hex. Only its SHA-256 hash ever reaches Firestore. */
  deviceSecret: string;
}

export type CreatePairingCodeRequest = DeviceCredentials;
export interface CreatePairingCodeResponse {
  code: string;
  /** Epoch ms. */
  expiresAt: number;
}

export interface ClaimPairingCodeRequest {
  code: string;
  name: string;
}
export interface ClaimPairingCodeResponse {
  deviceId: string;
  name: string;
}

export type TvSessionRequest = DeviceCredentials;
export type TvSessionResponse =
  { status: 'linked'; token: string; familyId: string } | { status: 'pending' };

export interface CreateFamilyRequest {
  name: string;
  timezone: string;
}
export interface CreateFamilyResponse {
  familyId: string;
}

/** Called by a TV (with its tv token) to unpair itself. Parents unlink through the rules. */
export type UnlinkDeviceRequest = Record<string, never>;
export interface UnlinkDeviceResponse {
  ok: true;
}

/** Parent: sync the family's Kids calendar now (the admin's "Sync now"). */
export type SyncCalendarNowRequest = Record<string, never>;
export interface SyncCalendarNowResponse {
  /** Events written for the next 30 days. */
  count: number;
}

/**
 * A Google Calendar secret iCal address, e.g.
 * https://calendar.google.com/calendar/ical/abc%40group.calendar.google.com/private-0123abcd/basic.ics
 * Kept in step with validCalendar() in firestore.rules.
 */
export const GOOGLE_ICAL_URL =
  /^https:\/\/calendar\.google\.com\/calendar\/ical\/[^/?#\s]+\/[^/?#\s]+\/basic\.ics$/;

export const isGoogleIcalUrl = (url: string): boolean =>
  url.length <= 600 && GOOGLE_ICAL_URL.test(url);

/** Settings for a new family (docs/SPEC.md "Key design decisions"). */
export const DEFAULT_FAMILY_SETTINGS: FamilySettings = {
  leaveTimes: { mon: '08:15', tue: '08:15', wed: '08:15', thu: '08:15', fri: '08:15' },
  destinations: { mon: 'School', tue: 'School', wed: 'School', thu: 'School', fri: 'School' },
  morningWindow: { start: '06:30', end: '08:30' },
  cartoonMinutes: 20,
  unlockRule: 'both',
};

export const DEFAULT_TV_NAME = 'Living room TV';
