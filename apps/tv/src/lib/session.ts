import { signInWithCustomToken, signOut } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import {
  CALLABLES,
  type CreatePairingCodeRequest,
  type CreatePairingCodeResponse,
  type TvSessionRequest,
  type TvSessionResponse,
  type UnlinkDeviceRequest,
  type UnlinkDeviceResponse,
} from '@tada/shared';
import { auth, functions } from './firebase';

const call =
  <Req, Res>(name: string) =>
  async (req: Req): Promise<Res> =>
    (await httpsCallable<Req, Res>(functions, name)(req)).data;

const createCode = call<CreatePairingCodeRequest, CreatePairingCodeResponse>(
  CALLABLES.createPairingCode,
);
let codeInFlight: Promise<CreatePairingCodeResponse> | null = null;

/**
 * Concurrent callers share one request. Two overlapping calls would each replace the
 * device's code on the server, so the screen could show a code that no longer exists.
 */
export function createPairingCode(req: CreatePairingCodeRequest): Promise<CreatePairingCodeResponse> {
  codeInFlight ??= createCode(req).finally(() => {
    codeInFlight = null;
  });
  return codeInFlight;
}
export const tvSession = call<TvSessionRequest, TvSessionResponse>(CALLABLES.tvSession);
export const unlinkDevice = call<UnlinkDeviceRequest, UnlinkDeviceResponse>(CALLABLES.unlinkDevice);

/** The family of the stored TV session, if it is this device's and still has claims. */
export async function storedSession(deviceId: string): Promise<string | null> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return null;
  try {
    const { claims } = await user.getIdTokenResult();
    if (claims.role === 'tv' && claims.deviceId === deviceId && typeof claims.familyId === 'string') {
      return claims.familyId;
    }
  } catch {
    // Expired token and no network: fall through to tvSession.
  }
  return null;
}

export const signInTv = (token: string) => signInWithCustomToken(auth, token);
export const signOutTv = () => signOut(auth);
