/**
 * Kids' name clips for Team Quest (TASK-018). When a kid is created or renamed, the
 * kidNameVoice trigger asks Google Cloud Text-to-Speech to say the name, saves the MP3 to
 * Storage at kidNameAudioPath and puts its download URL on the kid. A parent's recording
 * (nameAudioBy 'parent') always wins. What to do is decided by nameVoiceAction (@tada/shared,
 * pure); the side effects are injected so the emulator tests run without Google.
 */
import { applicationDefault } from 'firebase-admin/app';
import type { Firestore } from 'firebase-admin/firestore';
import { randomUUID } from 'node:crypto';
import { getStorage } from 'firebase-admin/storage';
import {
  GOOGLE_VOICE,
  NAME_AUDIO_TYPE,
  NAME_VOICE,
  kidDoc,
  kidNameAudioPath,
  nameVoiceAction,
  type Kid,
  type NameVoiceAction,
} from '@tada/shared';

export interface VoiceCtx {
  db: Firestore;
  /** Text → audio (MP3). */
  speak: (text: string) => Promise<Buffer>;
  /** Saves a Storage file and returns its download URL. */
  store: (path: string, data: Buffer, contentType: string) => Promise<string>;
  /** Deletes a Storage file (missing is fine). */
  remove: (path: string) => Promise<void>;
}

type KidData = Partial<Kid> | null;

/**
 * Runs after a kid write. Returns what it did. The final write happens in a transaction
 * that checks the kid still has the same name and no recording (a parent may have changed
 * either while the clip was being made).
 */
export async function kidNameVoice(
  ctx: VoiceCtx,
  familyId: string,
  kidId: string,
  before: KidData,
  after: KidData,
  /** The voice `ctx.speak` uses: the family's ElevenLabs voice id, or GOOGLE_VOICE. */
  voice: string = GOOGLE_VOICE,
): Promise<NameVoiceAction> {
  const action = nameVoiceAction(before, after, voice);
  const path = kidNameAudioPath(familyId, kidId);
  if (action.kind === 'remove') {
    await ctx.remove(path);
    return action;
  }
  if (action.kind !== 'make') return action;

  const audio = await ctx.speak(action.name);
  const url = await ctx.store(path, audio, NAME_AUDIO_TYPE);
  const ref = ctx.db.doc(kidDoc(familyId, kidId));
  const wrote = await ctx.db.runTransaction(async (tx) => {
    const now = (await tx.get(ref)).data() as Partial<Kid> | undefined;
    if (!now || now.nameAudioBy === 'parent' || now.name?.trim() !== action.name) return false;
    tx.update(ref, {
      nameAudioUrl: url,
      nameAudioBy: 'auto',
      nameAudioFor: action.name,
      nameAudioVoice: voice,
    });
    return true;
  });
  return wrote ? action : { kind: 'none' };
}

/** Google Cloud Text-to-Speech (REST; the functions' service account via ADC). */
export async function speakWithGoogle(text: string): Promise<Buffer> {
  const { access_token } = await applicationDefault().getAccessToken();
  const r = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
    method: 'POST',
    headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: { text },
      voice: { languageCode: NAME_VOICE.languageCode, name: NAME_VOICE.name },
      audioConfig: { audioEncoding: 'MP3', speakingRate: NAME_VOICE.speakingRate },
    }),
  });
  if (!r.ok) throw new Error(`Text-to-Speech ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const { audioContent } = (await r.json()) as { audioContent?: string };
  if (!audioContent) throw new Error('Text-to-Speech returned no audio');
  return Buffer.from(audioContent, 'base64');
}

/** The default bucket (Admin SDK; bypasses the Storage rules). */
/**
 * Saves a file in the default bucket (Admin SDK; bypasses the Storage rules) with its own
 * download token, and returns its download URL (what getDownloadURL would give; that call
 * is refused by the Storage emulator). A new token per save, so a remade clip gets a new URL.
 */
export async function storeInBucket(path: string, data: Buffer, contentType: string) {
  const bucket = getStorage().bucket();
  const token = randomUUID();
  await bucket.file(path).save(data, {
    contentType,
    resumable: false,
    metadata: { metadata: { firebaseStorageDownloadTokens: token } },
  });
  return downloadUrl(bucket.name, path, token, process.env.FIREBASE_STORAGE_EMULATOR_HOST);
}

/** A Firebase Storage download URL (the emulator's when `emulatorHost` is set). */
export function downloadUrl(bucket: string, path: string, token: string, emulatorHost?: string) {
  const origin = emulatorHost ? `http://${emulatorHost}` : 'https://firebasestorage.googleapis.com';
  return `${origin}/v0/b/${bucket}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
}

export async function removeFromBucket(path: string): Promise<void> {
  await getStorage().bucket().file(path).delete({ ignoreNotFound: true });
}
