/**
 * TaDa Cloud Functions entry point. Every function is exported from here.
 * Planned (docs/SPEC.md): dailyReset.
 */
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { defineBoolean, defineSecret } from 'firebase-functions/params';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onCall, type CallableRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { existsSync, readFileSync } from 'node:fs';
import {
  FAMILIES,
  FAMILY_COLLECTIONS,
  FUNCTIONS_REGION,
  GOOGLE_VOICE,
  familyDoc,
  gameVoiceSettings,
  nameVoiceAction,
  type Family,
  type Kid,
} from '@tada/shared';
import * as h from './handlers';
import * as voiceGame from './gameVoice';
import * as voice from './nameVoice';
import * as sync from './sync';
import * as voiceAnswer from './voiceAnswer';

// Same region as Firestore; maxInstances caps cost if something loops.
setGlobalOptions({ region: FUNCTIONS_REGION, maxInstances: 10 });

initializeApp();
const ctx = (): h.Ctx => ({ db: getFirestore(), auth: getAuth(), now: Date.now });

/**
 * App Check on the pairing and session callables. APPCHECK_ENFORCE (functions/.env.mytada)
 * is false for now: monitoring, where requests without a valid token still run and every
 * call logs whether it had one. Set it to true once the Firestick sends tokens.
 */
const APPCHECK_ENFORCE = defineBoolean('APPCHECK_ENFORCE', { default: false });
const appChecked = { enforceAppCheck: APPCHECK_ENFORCE };

/** Monitoring: one structured log line per call, filterable in Cloud Logging. */
function logAppCheck(name: string, req: CallableRequest): void {
  logger.info('appcheck', { fn: name, appCheck: req.app ? 'valid' : 'missing' });
}

/** TV, unauthenticated: get a 6-character code to show on screen. */
export const createPairingCode = onCall(appChecked, (req) => {
  logAppCheck('createPairingCode', req);
  return h.createPairingCode(ctx(), req.data);
});

/** Parent: link the TV showing `code` to the parent's family. */
export const claimPairingCode = onCall(appChecked, (req) => {
  logAppCheck('claimPairingCode', req);
  return h.claimPairingCode(ctx(), req.auth, req.data);
});

/** TV, unauthenticated: a custom token once linked, otherwise { status: 'pending' }. */
export const tvSession = onCall(appChecked, (req) => {
  logAppCheck('tvSession', req);
  return h.tvSession(ctx(), req.data);
});

/** Signed-in user with no family: create it and become its owner. */
export const createFamily = onCall((req) => h.createFamily(ctx(), req.auth, req.data));

/** TV (tv token): unpair itself. */
export const unlinkDevice = onCall((req) => h.unlinkDevice(ctx(), req.auth));

const syncCtx = (): sync.SyncCtx => ({
  db: getFirestore(),
  now: Date.now,
  fetchText: sync.fetchFeed,
  allowLocalFeeds: process.env.FUNCTIONS_EMULATOR === 'true',
});

/** Every 15 min: each family's Kids calendar (secret iCal address) → events/ for 30 days. */
export const syncKidsCalendar = onSchedule(
  { schedule: 'every 15 minutes', timeoutSeconds: 300, maxInstances: 1 },
  async () => {
    await sync.syncAllFamilies(syncCtx());
  },
);

/** Parent: sync the family's Kids calendar now (admin "Sync now"). */
export const syncCalendarNow = onCall({ timeoutSeconds: 60 }, (req) =>
  sync.syncCalendarNow(syncCtx(), req.auth),
);

/**
 * ElevenLabs (TASK-020): the API key is a Functions secret, read only inside these
 * functions. Until Daniel sets it (`firebase functions:secrets:set ELEVENLABS_API_KEY`) it
 * holds the placeholder "unset", and the game keeps its built-in clips. In the emulator,
 * "mock:<file>" (functions/dist/.secret.local) answers every line with that file.
 */
const ELEVENLABS_API_KEY = defineSecret('ELEVENLABS_API_KEY');

function speaker(): voiceGame.Speak | null {
  const key = voiceGame.apiKeyOrNull(ELEVENLABS_API_KEY.value());
  if (!key) return null;
  if (process.env.FUNCTIONS_EMULATOR === 'true' && key.startsWith('mock:')) {
    const file = key.slice(5);
    return async () => readFileSync(file);
  }
  return voiceGame.elevenLabs(key);
}

const voiceCtx = (): voiceGame.GameVoiceCtx => ({
  db: getFirestore(),
  speak: speaker(),
  store: voice.storeInBucket,
  log: (msg, data) => logger.info(msg, data),
});

/** Parent: make the family's game lines in its ElevenLabs voice, one batch per call. */
export const generateGameVoice = onCall(
  { secrets: [ELEVENLABS_API_KEY], timeoutSeconds: 300, memory: '512MiB' },
  (req) => voiceGame.generateGameVoice(voiceCtx(), req.auth),
);

/** Parent: a sample line in a voice (the admin's Preview); nothing is saved. */
export const previewGameVoice = onCall(
  { secrets: [ELEVENLABS_API_KEY], timeoutSeconds: 60 },
  (req) => voiceGame.previewGameVoice(voiceCtx(), req.auth, req.data),
);

/**
 * Speech to Text for answers by voice. In the emulator a "mock:<file>" key hears the words
 * in `<file>.txt` (edit it between presses), or nothing when there is no such file.
 */
function transcriber(): voiceAnswer.Transcribe | null {
  const key = voiceGame.apiKeyOrNull(ELEVENLABS_API_KEY.value());
  if (!key) return null;
  if (process.env.FUNCTIONS_EMULATOR === 'true' && key.startsWith('mock:')) {
    const file = `${key.slice(5)}.txt`;
    return async () => (existsSync(file) ? readFileSync(file, 'utf8').trim() : '');
  }
  return voiceAnswer.elevenLabsStt(key);
}

/**
 * Parent (the phone's Talk page, TASK-021): a spoken answer for the Team Quest turn on the
 * TV. The audio is turned into text in memory and never stored.
 */
export const answerByVoice = onCall({ secrets: [ELEVENLABS_API_KEY], timeoutSeconds: 30 }, (req) =>
  voiceAnswer.answerByVoice(
    {
      db: getFirestore(),
      transcribe: transcriber(),
      log: (msg, data) => logger.info(msg, data),
    },
    req.auth,
    req.data,
  ),
);

/**
 * A kid created or renamed: their name clip for Team Quest (Text-to-Speech → Storage →
 * kids/{kidId}.nameAudioUrl); a deleted kid's clip is removed. Parents' recordings win.
 * The emulator has no Text-to-Speech, so there it only logs (record a clip in the admin).
 */
export const kidNameVoice = onDocumentWritten(
  {
    document: `${FAMILIES}/{familyId}/${FAMILY_COLLECTIONS.kids}/{kidId}`,
    timeoutSeconds: 60,
    secrets: [ELEVENLABS_API_KEY],
  },
  async (event) => {
    const { familyId, kidId } = event.params;
    const before = (event.data?.before.data() as Partial<Kid> | undefined) ?? null;
    const after = (event.data?.after.data() as Partial<Kid> | undefined) ?? null;
    // The family's ElevenLabs voice when it has one and the key is set; else Google's.
    const eleven = speaker();
    const family = after
      ? ((await getFirestore().doc(familyDoc(familyId)).get()).data() as Family | undefined)
      : undefined;
    const gameVoice = eleven ? gameVoiceSettings(family) : null;
    const voiceId = gameVoice?.voiceId ?? GOOGLE_VOICE;
    if (
      !gameVoice &&
      process.env.FUNCTIONS_EMULATOR === 'true' &&
      nameVoiceAction(before, after).kind === 'make'
    ) {
      logger.info('nameVoice: no Text-to-Speech in the emulator', { familyId, kidId });
      return;
    }
    const done = await voice.kidNameVoice(
      {
        db: getFirestore(),
        speak: gameVoice ? (text) => eleven!(gameVoice.voiceId, text) : voice.speakWithGoogle,
        store: voice.storeInBucket,
        remove: voice.removeFromBucket,
      },
      familyId,
      kidId,
      before,
      after,
      voiceId,
    );
    if (done.kind !== 'none')
      logger.info('nameVoice', { familyId, kidId, did: done.kind, voiceId });
  },
);
