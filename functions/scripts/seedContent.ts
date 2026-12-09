/**
 * Writes the Growing Up content (developmentContent.ts) to content/development/ages/{age}.
 * Idempotent: each age doc is replaced only when it differs.
 *
 *   npm run seed:content                        # production (mytada), Application Default Credentials
 *   npm run seed:content -- --project <id>      # another project
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run seed:content   # the emulator (demo-tada)
 *   npm run seed:content -- --check             # read only: is each age there and current?
 *
 * Production needs Application Default Credentials for an account with Firestore access
 * on the project: `gcloud auth application-default login`. No service account keys.
 */
import { isDeepStrictEqual } from 'node:util';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { AGE_KEYS, developmentContentDoc, developmentIssues } from '@tada/shared';
import { DEVELOPMENT_CONTENT } from './developmentContent';

const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const flag = process.argv.indexOf('--project');
const checkOnly = process.argv.includes('--check');
const projectId = emulator
  ? (process.env.GCLOUD_PROJECT ?? 'demo-tada')
  : flag > 0
    ? process.argv[flag + 1]
    : 'mytada';
if (!projectId) {
  console.error('Usage: npm run seed:content -- --project <id>');
  process.exit(1);
}

const issues = AGE_KEYS.flatMap((age) => developmentIssues(age, DEVELOPMENT_CONTENT[age]));
if (issues.length) {
  console.error(`Refusing to seed, the content has problems:\n${issues.join('\n')}`);
  process.exit(1);
}

initializeApp(emulator ? { projectId } : { projectId, credential: applicationDefault() });
const db = getFirestore();

console.log(`Growing Up content → ${projectId}${emulator ? ` (emulator ${emulator})` : ''}`);
for (const age of AGE_KEYS) {
  const ref = db.doc(developmentContentDoc(age));
  const data = { items: DEVELOPMENT_CONTENT[age] };
  const current = (await ref.get()).data();
  if (isDeepStrictEqual(current, data)) {
    console.log(`  ${age}: unchanged (${data.items.length} items)`);
    continue;
  }
  if (checkOnly) {
    console.log(`  ${age}: ${current ? 'out of date' : 'missing'}`);
    process.exitCode = 1;
    continue;
  }
  await ref.set(data);
  console.log(`  ${age}: written (${data.items.length} items)`);
}
