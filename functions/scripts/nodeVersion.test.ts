/**
 * One Node version everywhere (TASK-036): Node 24 LTS (>= 24.12, what Firebase 13.5 declares)
 * for development, CI and the functions runtime (`nodejs24`, GA in the Firebase CLI).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const json = (p: string) => JSON.parse(read(p)) as Record<string, unknown>;

const MANIFESTS = [
  'package.json',
  'functions/package.json',
  'apps/admin/package.json',
  'apps/tv/package.json',
  'packages/shared/package.json',
];

describe('Node 24 LTS everywhere (TASK-036)', () => {
  it('.nvmrc is Node 24', () => {
    expect(read('.nvmrc').trim()).toBe('24');
  });

  it('every package.json asks for Node >= 24.12', () => {
    for (const m of MANIFESTS)
      expect((json(m).engines as { node?: string } | undefined)?.node, m).toBe('>=24.12');
  });

  it('the functions run on nodejs24 and are built for it', () => {
    const fns = (json('firebase.json').functions as { runtime: string }[])[0]!;
    expect(fns.runtime).toBe('nodejs24');
    expect(read('functions/build.mjs')).toContain("target: 'node24'");
  });

  it('every workflow takes Node from .nvmrc, never a hard-coded version', () => {
    const dir = join(ROOT, '.github/workflows');
    const files = [
      ...readdirSync(dir).map((f) => `.github/workflows/${f}`),
      '.github/actions/setup/action.yml',
    ];
    for (const f of files) {
      const text = read(f);
      expect(text, f).not.toMatch(/node-version:\s*['"]?\d/);
      if (text.includes('actions/setup-node'))
        expect(text, f).toContain('node-version-file: .nvmrc');
    }
  });
});
