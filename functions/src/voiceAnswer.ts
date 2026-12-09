/**
 * Answer by voice (TASK-021): the phone's Talk page sends a short recording; ElevenLabs
 * Speech to Text turns it into words, matchAnswer (@tada/shared) picks the card, and the
 * result goes on families/{fid}/live/game as `voiceAnswer` for the TV.
 *
 * Privacy: the audio lives only in this call's memory and is never stored. The transcript
 * is written only to the live game doc (the TV drops it with the next turn or the round's
 * end) and never logged.
 */
import { randomUUID } from 'node:crypto';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import {
  MAX_VOICE_ANSWER_BYTES,
  VOICE_LIMIT_TEXT,
  addVoiceAnswer,
  familyDoc,
  liveGameDoc,
  matchAnswer,
  voiceUsageDoc,
  ymd,
  type Family,
  type VoiceUsage,
  type AnswerByVoiceResponse,
  type LiveGame,
} from '@tada/shared';
import { NOT_SET_UP, SpeakError, parentFamily, withRetry } from './gameVoice';
import type { Caller } from './handlers';

/** Audio → words. */
export type Transcribe = (audio: Buffer, mimeType: string) => Promise<string>;

export interface VoiceAnswerCtx {
  db: Firestore;
  /** null when the ElevenLabs key isn't set: "Voice not set up yet". */
  transcribe: Transcribe | null;
  newId?: () => string;
  /** Clock for the family's day (the daily cap). */
  now?: () => number;
  log?: (msg: string, data: Record<string, unknown>) => void;
}

/** ElevenLabs' Speech to Text model. */
export const STT_MODEL = 'scribe_v1';

/** ElevenLabs Speech to Text (REST, multipart), English. */
export function elevenLabsStt(apiKey: string): Transcribe {
  return async (audio, mimeType) => {
    const form = new FormData();
    form.append('model_id', STT_MODEL);
    form.append('language_code', 'en');
    form.append('tag_audio_events', 'false');
    const ext = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : 'webm';
    form.append('file', new Blob([new Uint8Array(audio)], { type: mimeType }), `answer.${ext}`);
    const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
      method: 'POST',
      headers: { 'xi-api-key': apiKey },
      body: form,
    });
    if (!r.ok)
      throw new SpeakError(
        `ElevenLabs STT ${r.status}: ${(await r.text()).slice(0, 200)}`,
        r.status,
      );
    const body = (await r.json()) as { text?: unknown };
    return typeof body.text === 'string' ? body.text.trim() : '';
  };
}

const MIME = /^audio\/[a-z0-9.+-]{1,40}(;[ a-z0-9=.,"-]{0,60})?$/i;

function request(data: unknown): {
  turnId: string;
  audio: Buffer;
  mimeType: string;
  seconds: number;
} {
  const d = (data ?? {}) as Record<string, unknown>;
  const { turnId, audio, mimeType } = d;
  const seconds = typeof d.seconds === 'number' && Number.isFinite(d.seconds) ? d.seconds : 0;
  if (typeof turnId !== 'string' || !turnId || turnId.length > 64)
    throw new HttpsError('invalid-argument', 'Missing turn.');
  if (typeof mimeType !== 'string' || !MIME.test(mimeType))
    throw new HttpsError('invalid-argument', 'That recording type is not supported.');
  if (
    typeof audio !== 'string' ||
    audio.length === 0 ||
    audio.length > MAX_VOICE_ANSWER_BYTES * 1.4
  )
    throw new HttpsError('invalid-argument', 'That recording is too long.');
  const bytes = Buffer.from(audio, 'base64');
  if (bytes.length === 0 || bytes.length > MAX_VOICE_ANSWER_BYTES)
    throw new HttpsError('invalid-argument', 'That recording is too long.');
  return { turnId, audio: bytes, mimeType, seconds };
}

const NO_GAME = 'Start Team Quest on the TV';
const TURN_OVER = 'That turn is over.';
/** The key works for voices but wasn't given Speech to Text (ElevenLabs › API keys). */
export const NO_STT_PERMISSION = 'Turn on Speech to Text for the ElevenLabs key.';

/** Parent: a spoken answer for the current turn. */
export async function answerByVoice(
  ctx: VoiceAnswerCtx,
  caller: Caller | undefined,
  data: unknown,
): Promise<AnswerByVoiceResponse> {
  const fid = await parentFamily(ctx.db, caller);
  const { turnId, audio, mimeType, seconds } = request(data);
  const ref = ctx.db.doc(liveGameDoc(fid));
  const game = (await ref.get()).data() as LiveGame | undefined;
  if (!game?.active || !game.question) throw new HttpsError('failed-precondition', NO_GAME);
  if (game.turnId !== turnId) throw new HttpsError('failed-precondition', TURN_OVER);
  if (!ctx.transcribe) throw new HttpsError('failed-precondition', NOT_SET_UP);
  const transcribe = ctx.transcribe;
  const newId = ctx.newId ?? randomUUID;

  // The daily cap: count this answer before any audio leaves (concurrent calls can't pass it).
  const family = (await ctx.db.doc(familyDoc(fid)).get()).data() as Family | undefined;
  const today = ymd(new Date((ctx.now ?? Date.now)()), family?.timezone ?? 'UTC');
  const usageRef = ctx.db.doc(voiceUsageDoc(fid));
  const usage = await ctx.db.runTransaction(async (tx) => {
    const next = addVoiceAnswer(
      (await tx.get(usageRef)).data() as VoiceUsage | undefined,
      today,
      seconds,
    );
    if (next) tx.set(usageRef, next);
    return next;
  });
  if (!usage) {
    // Tell the TV too: it shows the limit and asks for the remote.
    await ref.update({
      voiceAnswer: {
        id: newId(),
        turnId,
        option: 'dailyLimit',
        transcript: '',
        at: FieldValue.serverTimestamp(),
      },
    });
    ctx.log?.('answerByVoice limit', { fid, day: today });
    throw new HttpsError('resource-exhausted', VOICE_LIMIT_TEXT);
  }

  const started = Date.now();
  let heard: string;
  try {
    heard = (await withRetry(() => transcribe(audio, mimeType), 3, 300)).slice(0, 300);
  } catch (e) {
    const s = e instanceof SpeakError ? e.status : 0;
    ctx.log?.('answerByVoice failed', { fid, status: s, bytes: audio.length, seconds });
    if (s === 401 && String(e).includes('missing_permissions'))
      throw new HttpsError('failed-precondition', NO_STT_PERMISSION);
    if (s === 401) throw new HttpsError('failed-precondition', NOT_SET_UP);
    throw new HttpsError('unavailable', "Couldn't reach the voice service. Try again.");
  }

  const option = matchAnswer(game.question, heard, game.removed ?? []);
  const answerId = newId();
  await ctx.db.runTransaction(async (tx) => {
    const now = (await tx.get(ref)).data() as LiveGame | undefined;
    if (!now?.active || now.turnId !== turnId)
      throw new HttpsError('failed-precondition', TURN_OVER);
    tx.update(ref, {
      voiceAnswer: {
        id: answerId,
        turnId,
        option: option ?? 'notUnderstood',
        transcript: heard,
        at: FieldValue.serverTimestamp(),
      },
    });
  });
  // Never the words: only whether a card was matched.
  ctx.log?.('answerByVoice', {
    fid,
    matched: option !== null,
    bytes: audio.length,
    seconds,
    today: usage.count,
    ms: Date.now() - started,
  });
  return { heard, option, answerId };
}
