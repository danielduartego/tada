/**
 * answerByVoice on the Firestore emulator, with Speech to Text mocked (TASK-021).
 * Run with `npm run test:functions`.
 */
import { deleteApp, initializeApp, type App } from 'firebase-admin/app';
import { Timestamp, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_FAMILY_SETTINGS,
  MAX_VOICE_ANSWER_BYTES,
  familyDoc,
  liveGameDoc,
  memberDoc,
  voiceUsageDoc,
  type LiveGame,
} from '@tada/shared';
import { MAX_VOICE_ANSWERS_PER_DAY, VOICE_LIMIT_TEXT } from '@tada/shared';
import { NOT_SET_UP, SpeakError } from './gameVoice';
import type { Caller } from './handlers';
import { NO_STT_PERMISSION, answerByVoice, type VoiceAnswerCtx } from './voiceAnswer';

const FID = 'famVoiceAnswer';
const parent: Caller = { uid: 'talkParent', token: {} };
const outsider: Caller = { uid: 'nobody', token: {} };
const AUDIO = Buffer.from('fake webm audio').toString('base64');
const ASK = { turnId: 'r1-0', audio: AUDIO, mimeType: 'audio/webm;codecs=opus', seconds: 1.5 };
/** 2026-12-07 08:00 in Vancouver (UTC-7): the family's day is 2026-12-07. */
const NOW = Date.parse('2026-12-07T15:00:00Z');
const TODAY = '2026-12-07';

let app: App;
let db: Firestore;
let heard: string;
let calls: { bytes: number; mimeType: string }[];
let logs: Record<string, unknown>[];
let ctx: VoiceAnswerCtx;

const TURN: Omit<LiveGame, 'updatedAt'> = {
  active: true,
  turnId: 'r1-0',
  kidId: 'mila',
  kidName: 'Mila',
  title: 'Find the number five!',
  question: {
    skill: 'numbers',
    level: 2,
    kind: 'pick-symbol',
    promptClip: 'number-5',
    options: [{ glyph: '6' }, { glyph: '5' }, { glyph: '3' }],
    answer: 1,
  },
  removed: [],
};

async function code(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return `${(e as { code?: string }).code}: ${(e as Error).message}`;
  }
  return 'resolved';
}

const live = async () => (await db.doc(liveGameDoc(FID)).get()).data() as LiveGame | undefined;

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run with `npm run test:functions`.');
  app = initializeApp({ projectId: 'demo-tada' }, 'voice-answer-test');
  db = getFirestore(app);
});

afterAll(() => app && deleteApp(app));

beforeEach(async () => {
  await fetch(
    `http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/demo-tada/databases/(default)/documents`,
    { method: 'DELETE' },
  );
  await db.doc(familyDoc(FID)).set({
    name: 'Talk family',
    timezone: 'America/Vancouver',
    settings: DEFAULT_FAMILY_SETTINGS,
  });
  await db.doc(memberDoc(FID, parent.uid)).set({ uid: parent.uid, role: 'owner' });
  await db.doc(liveGameDoc(FID)).set({ ...TURN, updatedAt: Timestamp.now() });
  heard = 'five';
  calls = [];
  logs = [];
  ctx = {
    db,
    transcribe: async (audio, mimeType) => {
      calls.push({ bytes: audio.length, mimeType });
      return heard;
    },
    newId: () => 'answer-1',
    now: () => NOW,
    log: (msg, data) => logs.push({ msg, ...data }),
  };
});

describe('answerByVoice', () => {
  it('a matched answer goes on the live game for the TV', async () => {
    expect(await answerByVoice(ctx, parent, ASK)).toEqual({
      heard: 'five',
      option: 1,
      answerId: 'answer-1',
    });
    expect(calls).toEqual([{ bytes: 15, mimeType: 'audio/webm;codecs=opus' }]);
    const a = (await live())!.voiceAnswer!;
    expect(a).toMatchObject({ id: 'answer-1', turnId: 'r1-0', option: 1, transcript: 'five' });
    expect(a.at).toBeInstanceOf(Timestamp);
  });

  it('not understood: says so, and the TV is told', async () => {
    heard = 'five or six';
    expect(await answerByVoice(ctx, parent, ASK)).toMatchObject({
      heard: 'five or six',
      option: null,
    });
    expect((await live())!.voiceAnswer!.option).toBe('notUnderstood');
    heard = '';
    expect(await answerByVoice(ctx, parent, ASK)).toMatchObject({ heard: '', option: null });
  });

  it('cards picked wrong are out of play', async () => {
    await db.doc(liveGameDoc(FID)).update({ removed: [1] });
    expect((await answerByVoice(ctx, parent, ASK)).option).toBeNull();
  });

  it('never logs or stores the words or the audio', async () => {
    heard = 'five please';
    await answerByVoice(ctx, parent, ASK);
    expect(logs).toEqual([
      {
        msg: 'answerByVoice',
        fid: FID,
        matched: true,
        bytes: 15,
        seconds: 1.5,
        today: 1,
        ms: expect.any(Number),
      },
    ]);
    expect(JSON.stringify(logs)).not.toMatch(/five/);
    expect(JSON.stringify(await live())).not.toContain(AUDIO);
  });

  it('no game, or the turn moved on: nothing is sent', async () => {
    expect(await code(answerByVoice(ctx, parent, { ...ASK, turnId: 'r1-3' }))).toBe(
      'failed-precondition: That turn is over.',
    );
    await db.doc(liveGameDoc(FID)).set({ active: false, updatedAt: Timestamp.now() });
    expect(await code(answerByVoice(ctx, parent, ASK))).toMatch(
      /^failed-precondition: Start Team Quest/,
    );
    await db.doc(liveGameDoc(FID)).delete();
    expect(await code(answerByVoice(ctx, parent, ASK))).toMatch(/^failed-precondition/);
    expect(calls).toEqual([]);
  });

  it('parents of the family only; bad requests are refused', async () => {
    expect(await code(answerByVoice(ctx, undefined, ASK))).toMatch(/^unauthenticated/);
    expect(await code(answerByVoice(ctx, outsider, ASK))).toMatch(/^permission-denied/);
    expect(await code(answerByVoice(ctx, parent, { ...ASK, mimeType: 'text/html' }))).toMatch(
      /^invalid-argument/,
    );
    expect(await code(answerByVoice(ctx, parent, { ...ASK, audio: '' }))).toMatch(
      /^invalid-argument/,
    );
    const big = Buffer.alloc(MAX_VOICE_ANSWER_BYTES + 1).toString('base64');
    expect(await code(answerByVoice(ctx, parent, { ...ASK, audio: big }))).toMatch(
      /^invalid-argument: That recording is too long/,
    );
    expect(calls).toEqual([]);
  });

  it('without the key, or without Speech to Text on it: words for the parent', async () => {
    expect(await code(answerByVoice({ ...ctx, transcribe: null }, parent, ASK))).toBe(
      `failed-precondition: ${NOT_SET_UP}`,
    );
    const noPermission: VoiceAnswerCtx = {
      ...ctx,
      transcribe: async () => {
        throw new SpeakError('ElevenLabs STT 401: {"status":"missing_permissions"}', 401);
      },
    };
    expect(await code(answerByVoice(noPermission, parent, ASK))).toBe(
      `failed-precondition: ${NO_STT_PERMISSION}`,
    );
    const down: VoiceAnswerCtx = {
      ...ctx,
      transcribe: async () => {
        throw new SpeakError('ElevenLabs STT 400: bad audio', 400);
      },
    };
    expect(await code(answerByVoice(down, parent, ASK))).toMatch(/^unavailable/);
    expect((await live())!.voiceAnswer).toBeUndefined();
  });

  it("counts each answer and the seconds of audio for the family's day", async () => {
    await answerByVoice(ctx, parent, ASK);
    await answerByVoice(ctx, parent, { ...ASK, seconds: 2.25 });
    expect((await db.doc(voiceUsageDoc(FID)).get()).data()).toEqual({
      day: TODAY,
      count: 2,
      seconds: 3.8,
    });
  });

  it(`refuses after ${MAX_VOICE_ANSWERS_PER_DAY} a day: nothing is sent, phone and TV are told`, async () => {
    await db
      .doc(voiceUsageDoc(FID))
      .set({ day: TODAY, count: MAX_VOICE_ANSWERS_PER_DAY, seconds: 400 });
    expect(await code(answerByVoice(ctx, parent, ASK))).toBe(
      `resource-exhausted: ${VOICE_LIMIT_TEXT}`,
    );
    expect(calls).toEqual([]);
    expect((await live())!.voiceAnswer).toMatchObject({ option: 'dailyLimit', transcript: '' });
    expect((await db.doc(voiceUsageDoc(FID)).get()).data()!.count).toBe(MAX_VOICE_ANSWERS_PER_DAY);
  });

  it('a new day starts again from zero', async () => {
    await db
      .doc(voiceUsageDoc(FID))
      .set({ day: '2026-12-06', count: MAX_VOICE_ANSWERS_PER_DAY, seconds: 400 });
    expect((await answerByVoice(ctx, parent, ASK)).option).toBe(1);
    expect((await db.doc(voiceUsageDoc(FID)).get()).data()).toEqual({
      day: TODAY,
      count: 1,
      seconds: 1.5,
    });
  });
});
