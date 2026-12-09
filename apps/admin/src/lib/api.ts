import { httpsCallable } from 'firebase/functions';
import {
  CALLABLES,
  type AnswerByVoiceRequest,
  type AnswerByVoiceResponse,
  type ClaimPairingCodeRequest,
  type ClaimPairingCodeResponse,
  type CreateFamilyRequest,
  type CreateFamilyResponse,
  type GenerateGameVoiceRequest,
  type GenerateGameVoiceResponse,
  type PreviewGameVoiceRequest,
  type PreviewGameVoiceResponse,
  type SyncCalendarNowRequest,
  type SyncCalendarNowResponse,
} from '@tada/shared';
import { functions } from './firebase';

const call =
  <Req, Res>(name: string) =>
  async (req: Req): Promise<Res> =>
    (await httpsCallable<Req, Res>(functions, name)(req)).data;

export const createFamily = call<CreateFamilyRequest, CreateFamilyResponse>(CALLABLES.createFamily);
export const claimPairingCode = call<ClaimPairingCodeRequest, ClaimPairingCodeResponse>(
  CALLABLES.claimPairingCode,
);
export const syncCalendarNow = call<SyncCalendarNowRequest, SyncCalendarNowResponse>(
  CALLABLES.syncCalendarNow,
);

// Team Quest host voice (TASK-020). A batch of lines can take a while: allow 5 minutes.
export const generateGameVoice = async (): Promise<GenerateGameVoiceResponse> =>
  (
    await httpsCallable<GenerateGameVoiceRequest, GenerateGameVoiceResponse>(
      functions,
      CALLABLES.generateGameVoice,
      { timeout: 300_000 },
    )({})
  ).data;
export const previewGameVoice = call<PreviewGameVoiceRequest, PreviewGameVoiceResponse>(
  CALLABLES.previewGameVoice,
);

// Answer by voice (TASK-021): the Talk page's recording → the card it names.
export const answerByVoice = call<AnswerByVoiceRequest, AnswerByVoiceResponse>(
  CALLABLES.answerByVoice,
);
