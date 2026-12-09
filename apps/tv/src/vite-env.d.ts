/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN: string;
  readonly VITE_FIREBASE_PROJECT_ID: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID: string;
  readonly VITE_FIREBASE_APP_ID: string;
  readonly VITE_USE_EMULATORS?: string;
  /** App Check (reCAPTCHA Enterprise site key); App Check is off without it. */
  readonly VITE_RECAPTCHA_ENTERPRISE_KEY?: string;
  /** App Check debug token, last resort only (it ends up in the public bundle). */
  readonly VITE_APPCHECK_DEBUG_TOKEN?: string;
  /** Shown on the pairing screen. Defaults to the live admin site. */
  readonly VITE_ADMIN_HOST?: string;
}
