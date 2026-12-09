import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import { FUNCTIONS_REGION } from '@tada/shared';
import { startAppCheck } from './appCheck';

const env = import.meta.env;

/**
 * Emulators only in `vite dev`. .env.local also applies to `vite build`, so checking DEV
 * keeps a deploy from ever pointing the live site at localhost.
 */
export const usingEmulators =
  import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === 'true';

const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY || 'demo-key',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  // The emulators hold the seeded data under the offline project demo-tada.
  projectId: usingEmulators ? 'demo-tada' : env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
});

// Before any callable, so its requests carry a token.
export const appCheckOn = startAppCheck(app, usingEmulators);

export const auth = getAuth(app);
/**
 * Offline persistence on the real project, so a tile checked while the Wi-Fi drops stays
 * done and its write is sent later, even across an app restart. Emulator runs keep the
 * default memory cache, so a reset emulator never shows stale cached data.
 */
export const db = initializeFirestore(
  app,
  usingEmulators
    ? {}
    : { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) },
);
export const functions = getFunctions(app, FUNCTIONS_REGION);

if (usingEmulators) {
  // Same host as the page, so the Firestick reaches the Mac's emulators over the LAN.
  const host = location.hostname;
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  connectFunctionsEmulator(functions, host, 5001);
}

export const ADMIN_HOST = env.VITE_ADMIN_HOST || (usingEmulators ? 'localhost:5174' : 'mytada-admin.web.app');
