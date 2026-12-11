import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  HAIKU_MAX_TURNS,
  MODELS,
  SONNET_MAX_TURNS,
  SMALL_PR_LINES,
  isDocsOnly,
  planReview,
  type PrFile,
} from './reviewPlan';

const f = (path: string, additions = 10, deletions = 0): PrFile => ({ path, additions, deletions });

describe('which files are docs (TASK-040)', () => {
  it('counts docs/**, any .md and images as docs; everything else is code', () => {
    for (const p of [
      'docs/STATUS.md',
      'docs/tasks/TASK-040-token-diet.md',
      'docs/notes/weather.md',
      'docs/design/rebrand/Main.dc.html',
      'CLAUDE.md',
      'README.md',
      '.claude/commands/next.md',
      'docs/img/demo.gif',
      'apps/tv/brand/preview.png',
      'assets/icon.svg',
      'a/b.JPG',
      'x.webp',
    ])
      expect(isDocsOnly(p), p).toBe(true);
    for (const p of [
      'apps/tv/src/lib/weather.ts',
      'firestore/firestore.rules',
      '.github/workflows/ai-review.yml',
      'package.json',
      '.claude/settings.json',
      'apps/tv/src/lib/fixtures/open-meteo.json',
      'docsy/x.ts',
      'scripts/no-secrets.mjs',
    ])
      expect(isDocsOnly(p), p).toBe(false);
  });
});

describe('planReview (TASK-040)', () => {
  it('skips a PR that changes only docs, markdown or images', () => {
    expect(planReview([f('docs/STATUS.md'), f('CLAUDE.md', 400), f('x.png')])).toEqual({
      review: false,
      model: null,
      codeLines: 0,
      maxTurns: null,
      reason: 'docs, markdown and images only',
    });
  });

  it('still reviews docs only when Daniel asks with the ai-review label', () => {
    const p = planReview([f('docs/STATUS.md')], { onDemand: true });
    expect(p).toMatchObject({ review: true, model: MODELS.small, codeLines: 0 });
  });

  it('Haiku under 150 changed lines of code, Sonnet from 150; docs lines do not count', () => {
    expect(SMALL_PR_LINES).toBe(150);
    const small = planReview([f('apps/tv/src/a.ts', 100, 49), f('docs/reports/TASK-1.md', 300)]);
    expect(small).toMatchObject({ review: true, model: MODELS.small, codeLines: 149 });
    const big = planReview([f('apps/tv/src/a.ts', 100, 50)]);
    expect(big).toMatchObject({ review: true, model: MODELS.large, codeLines: 150 });
  });

  it('reviews an empty file list with the big model (nothing to judge by)', () => {
    expect(planReview([])).toMatchObject({ review: true, model: MODELS.large });
  });

  it('never uses the author model (Opus)', () => {
    expect(MODELS.small).toMatch(/^claude-haiku-/);
    expect(MODELS.large).toMatch(/^claude-sonnet-/);
  });

  it('caps the turns at 10 for Haiku and 14 for Sonnet (TASK-043)', () => {
    expect(HAIKU_MAX_TURNS).toBe(10);
    expect(SONNET_MAX_TURNS).toBe(14);
    expect(planReview([f('apps/tv/src/a.ts', 20)]).maxTurns).toBe(10);
    expect(planReview([f('apps/tv/src/a.ts', 200)]).maxTurns).toBe(14);
    expect(planReview([])).toMatchObject({ model: MODELS.large, maxTurns: 14 });
    expect(planReview([f('docs/a.md')]).maxTurns).toBeNull();
  });
});

describe('the CLI the workflow runs', () => {
  const script = join(resolve(fileURLToPath(new URL('.', import.meta.url))), 'reviewPlan.ts');
  const run = (files: PrFile[], ...args: string[]) => {
    const dir = mkdtempSync(join(tmpdir(), 'review-plan-'));
    const file = join(dir, 'pr.json');
    writeFileSync(file, JSON.stringify({ files }));
    return execFileSync(
      process.execPath,
      ['--experimental-strip-types', '--no-warnings', script, file, ...args],
      { encoding: 'utf8' },
    );
  };

  it('prints GITHUB_OUTPUT lines, with the turn cap of the chosen model (TASK-043)', () => {
    expect(run([f('apps/tv/src/a.ts', 20)])).toBe(
      `review=true\nmodel=${MODELS.small}\nmax_turns=10\ncode_lines=20\n`,
    );
    expect(run([f('apps/tv/src/a.ts', 200)])).toBe(
      `review=true\nmodel=${MODELS.large}\nmax_turns=14\ncode_lines=200\n`,
    );
    expect(run([f('docs/a.md')])).toBe('review=false\nmodel=\nmax_turns=\ncode_lines=0\n');
    expect(run([f('docs/a.md')], '--on-demand')).toContain('review=true');
  });
});
