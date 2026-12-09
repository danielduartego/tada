import type { FirebaseApp } from 'firebase/app';
import { ReCaptchaEnterpriseProvider, initializeAppCheck } from 'firebase/app-check';

/**
 * Firebase App Check with reCAPTCHA Enterprise, on the real project only, and only once
 * VITE_RECAPTCHA_ENTERPRISE_KEY is set (.env.local; see CLAUDE.md "App Check"). The
 * callables createPairingCode, tvSession and claimPairingCode check the token (monitoring
 * until APPCHECK_ENFORCE is true).
 *
 * VITE_APPCHECK_DEBUG_TOKEN is a last resort for a device where reCAPTCHA can't run: it is
 * built into the page, so anyone can read it. Register it in the console only if needed.
 */
export function startAppCheck(app: FirebaseApp, usingEmulators: boolean): boolean {
  const key = import.meta.env.VITE_RECAPTCHA_ENTERPRISE_KEY;
  if (usingEmulators || !key) return false;
  const debug = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN;
  if (debug) (self as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string }).FIREBASE_APPCHECK_DEBUG_TOKEN = debug;
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(key),
    isTokenAutoRefreshEnabled: true,
  });
  return true;
}
