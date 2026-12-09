import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import { connectStorageEmulator, getStorage } from 'firebase/storage';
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
  storageBucket: usingEmulators ? 'demo-tada.appspot.com' : env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
});

// Before any callable, so its requests carry a token.
export const appCheckOn = startAppCheck(app, usingEmulators);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app, FUNCTIONS_REGION);
export const storage = getStorage(app);

if (usingEmulators) {
  // Same host as the page, so a phone on the LAN reaches the Mac's emulators.
  const host = location.hostname;
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  connectFunctionsEmulator(functions, host, 5001);
  connectStorageEmulator(storage, host, 9199);
}

