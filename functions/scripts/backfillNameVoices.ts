/**
 * One-off: name clips for kids that have none (TASK-018). It doesn't call Text-to-Speech
 * itself: it writes a small change to each such kid, and the deployed kidNameVoice
 * trigger makes the clip. Deploy the functions first.
 *
 *   npm run backfill:names                    # production (mytada), Application Default Credentials
 *   npm run backfill:names -- --check         # read only: list the kids that need one
 *
 * Safe to run again: kids with a clip, or a parent's recording, are left alone.
 */
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { backfillNameVoices } from './nameVoices';

const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const check = process.argv.includes('--check');
const projectId = emulator ? (process.env.GCLOUD_PROJECT ?? 'demo-tada') : 'mytada';

initializeApp(emulator ? { projectId } : { projectId, credential: applicationDefault() });
const kids = await backfillNameVoices(getFirestore(), !check);

console.log(
  `Name clips → ${projectId}${emulator ? ` (emulator ${emulator})` : ''}${check ? ' (check only)' : ''}`,
);
if (kids.length === 0) console.log('  every kid has a name clip');
for (const k of kids)
  console.log(
    `  ${check ? 'would ask' : 'asked'} for ${k.name} (${k.path}): ${JSON.stringify(k.patch)}`,
  );
