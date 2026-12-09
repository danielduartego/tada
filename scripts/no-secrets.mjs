// After `npm run build`: the ElevenLabs key (TASK-020) and its API must never reach the TV
// or admin bundles. Scans apps/*/dist and fails the build on a match.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const PATTERNS = [
  /ELEVENLABS_API_KEY/,
  /xi-api-key/i,
  /api\.elevenlabs\.io/,
  /\bsk_[A-Za-z0-9]{20,}/,
];
const files = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });

let bad = 0;
for (const app of ['apps/tv/dist', 'apps/admin/dist']) {
  for (const f of files(app).filter((f) => /\.(js|html|css|map|json|txt)$/.test(f))) {
    const text = readFileSync(f, 'utf8');
    for (const p of PATTERNS)
      if (p.test(text)) {
        console.error(`Secret pattern ${p} found in ${f}`);
        bad++;
      }
  }
}
if (bad) process.exit(1);
console.log('no-secrets: TV and admin bundles are clean');
