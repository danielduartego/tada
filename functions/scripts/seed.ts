/**
 * Seeds the demo family into the Firestore EMULATOR.
 *   npm run emulators            # in one terminal
 *   npm run seed                 # in another
 * SEED_PARENT_UID=<uid> links the demo family to a user you signed in with on the
 * Auth emulator. Refuses to run against a real project.
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { AGE_KEYS, developmentContentDoc } from '@tada/shared';
import { buildDemoFamily, DEMO_FAMILY_ID } from './demoFamily';
import { migrateBuddies } from './buddies';
import { DEVELOPMENT_CONTENT } from './developmentContent';

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host) {
  console.error(
    'Refusing to seed: FIRESTORE_EMULATOR_HOST is not set. The seed only runs against the emulator.',
  );
  process.exit(1);
}

const projectId = process.env.GCLOUD_PROJECT ?? 'demo-tada';
initializeApp({ projectId });
const db = getFirestore();

const docs = buildDemoFamily(new Date(), process.env.SEED_PARENT_UID || undefined);
const batch = db.batch();
for (const { path, data } of docs) batch.set(db.doc(path), data);
// Growing Up content (shared by every family).
for (const age of AGE_KEYS)
  batch.set(db.doc(developmentContentDoc(age)), { items: DEVELOPMENT_CONTENT[age] });
await batch.commit();
// Any other family in the emulator gets buddies and the new colours too.
await migrateBuddies(db, true);

console.log(
  `Seeded ${docs.length} docs for ${DEMO_FAMILY_ID} and the Growing Up content into ${projectId} at ${host}.`,
);
