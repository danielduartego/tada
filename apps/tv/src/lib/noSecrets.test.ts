import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });

describe('the ElevenLabs key stays in the functions (TASK-020)', () => {
  it('no client or shared source names the secret or calls ElevenLabs', () => {
    const sources = ['apps/tv/src', 'apps/admin/src', 'packages/shared/src']
      .flatMap((d) => files(join(ROOT, d)))
      .filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith('noSecrets.test.ts'));
    expect(sources.length).toBeGreaterThan(50);
    for (const f of sources) {
      const text = readFileSync(f, 'utf8');
      expect(text, f).not.toMatch(/ELEVENLABS_API_KEY|xi-api-key|api\.elevenlabs\.io/i);
    }
  });
});
