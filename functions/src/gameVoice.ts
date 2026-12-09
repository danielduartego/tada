/**
 * Team Quest's host voice with ElevenLabs (TASK-020). The API key is the Functions secret
 * ELEVENLABS_API_KEY and never leaves the functions. Lines come from GAME_VOICE_LINES
 * (@tada/shared); each is saved once per voice at gameVoiceAudioPath, and the manifest
 * families/{fid}/gameVoices/{voiceId} lists their URLs for the TV. Kids' name clips are
 * remade in the same voice (a parent's recording still wins).
 */
import { FieldPath, FieldValue, type Firestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import {
  GAME_VOICE_KEYS,
  NAME_AUDIO_TYPE,
  VOICE_NOT_SET_UP,
  familyDoc,
  gameVoiceAudioPath,
  gameVoiceDoc,
  gameVoiceSettings,
  isVoiceId,
  kidDoc,
  kidNameAudioPath,
  kidsCol,
  nameVoiceAction,
  voicePlan,
  type Family,
  type GameVoiceManifest,
  type GenerateGameVoiceResponse,
  type Kid,
  type PreviewGameVoiceResponse,
  type VoiceJob,
} from '@tada/shared';
import { familyOf, type Caller } from './handlers';

/** Text → MP3 in an ElevenLabs voice. */
export type Speak = (voiceId: string, text: string) => Promise<Buffer>;

export interface GameVoiceCtx {
  db: Firestore;
  /** null when the secret isn't set: "Voice not set up yet". */
  speak: Speak | null;
  store: (path: string, data: Buffer, contentType: string) => Promise<string>;
  /** Jobs per call, so a call fits the function timeout (the admin calls again). */
  batch?: number;
  log?: (msg: string, data: Record<string, unknown>) => void;
}

/** A current model for short, warm lines (multilingual v2: the most natural for prompts). */
export const ELEVEN_MODEL = 'eleven_multilingual_v2';
export const NOT_SET_UP = VOICE_NOT_SET_UP;
export const SAMPLE_LINE = "Hi! Let's play Team Quest. Find the red one!";
const BATCH = 25;

/** An ElevenLabs error (keeps the HTTP status for retries and messages). */
export class SpeakError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** The secret's value, or null when it isn't set (empty, or a placeholder word). */
export function apiKeyOrNull(value: string | undefined): string | null {
  const v = (value ?? '').trim();
  return v && !['unset', 'placeholder'].includes(v.toLowerCase()) ? v : null;
}

/** ElevenLabs Text-to-Speech (REST). */
export function elevenLabs(apiKey: string): Speak {
  return async (voiceId, text) => {
    const r = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
        body: JSON.stringify({
          text,
          model_id: ELEVEN_MODEL,
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
            style: 0.3,
            use_speaker_boost: true,
          },
        }),
      },
    );
    if (!r.ok)
      throw new SpeakError(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 200)}`, r.status);
    return Buffer.from(await r.arrayBuffer());
  };
}

const retryable = (e: unknown) => {
  const s = e instanceof SpeakError ? e.status : 0;
  return s === 0 || s === 429 || s >= 500;
};

/** Retries rate limits, server errors and network failures with exponential backoff. */
export async function withRetry<T>(
  fn: () => Promise<T>,
  tries = 4,
  baseMs = 500,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= tries - 1 || !retryable(e)) throw e;
      await wait(baseMs * 2 ** i);
    }
  }
}

/** Words for a parent from an ElevenLabs failure. */
function speakFailure(e: unknown): HttpsError {
  const s = e instanceof SpeakError ? e.status : 0;
  if (s === 401) return new HttpsError('failed-precondition', NOT_SET_UP);
  if (s === 404 || s === 400 || s === 422)
    return new HttpsError('invalid-argument', "ElevenLabs didn't accept that voice ID.");
  return new HttpsError('unavailable', "Couldn't reach ElevenLabs. Try again in a minute.");
}

/** The caller's family, or an error for a signed-out user or one with no family. */
export async function parentFamily(db: Firestore, caller: Caller | undefined): Promise<string> {
  if (!caller) throw new HttpsError('unauthenticated', 'Sign in first.');
  const fid = await familyOf(db, caller.uid);
  if (!fid) throw new HttpsError('permission-denied', 'No family for this account.');
  return fid;
}

/** Parent: a sample line in a voice, not saved (the admin's ▶ Preview). */
export async function previewGameVoice(
  ctx: GameVoiceCtx,
  caller: Caller | undefined,
  data: unknown,
): Promise<PreviewGameVoiceResponse> {
  await parentFamily(ctx.db, caller);
  const voiceId = (data as { voiceId?: unknown } | null)?.voiceId;
  if (!isVoiceId(voiceId))
    throw new HttpsError('invalid-argument', "That doesn't look like a voice ID.");
  if (!ctx.speak) throw new HttpsError('failed-precondition', NOT_SET_UP);
  const speak = ctx.speak;
  try {
    const audio = await withRetry(() => speak(voiceId, SAMPLE_LINE));
    ctx.log?.('gameVoice preview', { voiceId, chars: SAMPLE_LINE.length });
    return { audio: audio.toString('base64'), text: SAMPLE_LINE };
  } catch (e) {
    throw speakFailure(e);
  }
}

/**
 * Parent: one batch of the family's voice lines and name clips. Skips what's made; the
 * whole remaining run must fit the cost guard. Call again while `remaining` > 0.
 */
export async function generateGameVoice(
  ctx: GameVoiceCtx,
  caller: Caller | undefined,
): Promise<GenerateGameVoiceResponse> {
  const fid = await parentFamily(ctx.db, caller);
  const family = (await ctx.db.doc(familyDoc(fid)).get()).data() as Family | undefined;
  const voice = gameVoiceSettings(family);
  if (!voice) throw new HttpsError('failed-precondition', 'Pick a game voice first.');
  if (!ctx.speak) throw new HttpsError('failed-precondition', NOT_SET_UP);
  const speak = ctx.speak;
  const { voiceId } = voice;
  const manifestRef = ctx.db.doc(gameVoiceDoc(fid, voiceId));
  const manifest = (await manifestRef.get()).data() as GameVoiceManifest | undefined;
  const lines = { ...(manifest?.lines ?? {}) };

  const kids = await ctx.db.collection(kidsCol(fid)).get();
  const names: VoiceJob[] = kids.docs
    .filter((d) => nameVoiceAction(null, d.data() as Kid, voiceId).kind === 'make')
    .map((d) => ({ key: `name:${d.id}`, text: String((d.data() as Kid).name).trim() }));
  const plan = voicePlan(lines, names);
  if (!plan.ok) {
    ctx.log?.('gameVoice refused', { fid, voiceId, chars: plan.chars });
    throw new HttpsError(
      'resource-exhausted',
      `That would send ${plan.chars} characters to ElevenLabs (the limit is 20,000 a run).`,
    );
  }
  await manifestRef.set(
    { voiceId, total: GAME_VOICE_KEYS.length, status: 'making', lines },
    { merge: true },
  );

  const batch = plan.todo.slice(0, ctx.batch ?? BATCH);
  let chars = 0;
  try {
    for (const job of batch) {
      const audio = await withRetry(() => speak(voiceId, job.text));
      chars += job.text.length;
      if (job.key.startsWith('name:')) {
        const kidId = job.key.slice(5);
        const url = await ctx.store(kidNameAudioPath(fid, kidId), audio, NAME_AUDIO_TYPE);
        const ref = ctx.db.doc(kidDoc(fid, kidId));
        await ctx.db.runTransaction(async (tx) => {
          const now = (await tx.get(ref)).data() as Kid | undefined;
          if (!now || now.nameAudioBy === 'parent' || now.name?.trim() !== job.text) return;
          tx.update(ref, {
            nameAudioUrl: url,
            nameAudioBy: 'auto',
            nameAudioFor: job.text,
            nameAudioVoice: voiceId,
          });
        });
      } else {
        const url = await ctx.store(
          gameVoiceAudioPath(fid, voiceId, job.key),
          audio,
          NAME_AUDIO_TYPE,
        );
        lines[job.key] = url;
        await manifestRef.update(new FieldPath('lines', job.key), url);
      }
    }
  } catch (e) {
    await manifestRef.update({
      status: 'error',
      error: String(e).slice(0, 300),
      chars: FieldValue.increment(chars),
    });
    ctx.log?.('gameVoice failed', { fid, voiceId, chars, error: String(e).slice(0, 300) });
    throw e instanceof HttpsError ? e : speakFailure(e);
  }

  const remaining = plan.todo.length - batch.length;
  const made = GAME_VOICE_KEYS.filter((k) => lines[k]).length;
  await manifestRef.update({
    status: remaining === 0 ? 'ready' : 'making',
    error: FieldValue.delete(),
    chars: FieldValue.increment(chars),
  });
  ctx.log?.('gameVoice batch', { fid, voiceId, chars, made, remaining });
  return { voiceId, made, total: GAME_VOICE_KEYS.length, remaining, chars };
}
