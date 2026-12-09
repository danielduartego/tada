/**
 * One-off: give every kid a buddy and a colour from the new palette (TASK-011).
 *
 *   npm run migrate:buddies                       # production (mytada), Application Default Credentials
 *   npm run migrate:buddies -- --check            # read only: list what would change
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migrate:buddies   # the emulator (demo-tada)
 *
 * Production needs `gcloud auth application-default login` with an account that can
 * write Firestore on the project. Safe to run again: it only changes kids that need it.
 */
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { migrateBuddies } from './buddies';

const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const check = process.argv.includes('--check');
const flag = process.argv.indexOf('--project');
const projectId = emulator
  ? (process.env.GCLOUD_PROJECT ?? 'demo-tada')
  : flag > 0
    ? process.argv[flag + 1]
    : 'mytada';

initializeApp(emulator ? { projectId } : { projectId, credential: applicationDefault() });
const changes = await migrateBuddies(getFirestore(), !check);

console.log(
  `Buddies → ${projectId}${emulator ? ` (emulator ${emulator})` : ''}${check ? ' (check only)' : ''}`,
);
if (changes.length === 0) console.log('  every kid already has a buddy and a new colour');
for (const c of changes)
  console.log(
    `  ${check ? 'would update' : 'updated'} ${c.path} (${c.name}): ${JSON.stringify(c.changes)}`,
  );
