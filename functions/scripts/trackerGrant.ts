/**
 * TaskTracker (TASK-022): give an account the `tracker: true` custom claim, so it can read
 * tracker/board. One-off; keeps the account's other claims. The account must have signed in
 * to the admin once. The page refreshes its token, so a reload is enough afterwards.
 *
 *   npm run tracker:grant -- <email>              # production (mytada), Application Default Credentials
 *   npm run tracker:grant -- <email> --revoke
 *   FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 npm run tracker:grant -- <email>   # the emulator
 */
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const email = process.argv.slice(2).find((a) => a.includes('@'));
const revoke = process.argv.includes('--revoke');
if (!email) {
  console.error('Usage: npm run tracker:grant -- <email> [--revoke]');
  process.exit(1);
}
const emulator = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const projectId = emulator ? (process.env.GCLOUD_PROJECT ?? 'demo-tada') : 'mytada';
// Identity Toolkit wants a quota project with user (ADC) credentials.
if (!emulator) process.env.GOOGLE_CLOUD_QUOTA_PROJECT ??= projectId;
initializeApp(emulator ? { projectId } : { projectId, credential: applicationDefault() });

const auth = getAuth();
const user = await auth.getUserByEmail(email);
const claims = { ...(user.customClaims ?? {}) };
if (revoke) delete claims.tracker;
else claims.tracker = true;
await auth.setCustomUserClaims(user.uid, claims);
console.log(
  `${revoke ? 'Removed' : 'Gave'} TaskTracker access ${revoke ? 'from' : 'to'} ${email} on ${projectId}.`,
);
