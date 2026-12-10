import { describe, expect, it } from 'vitest';
import {
  firstCommitProblems,
  groupTests,
  noTestsApproved,
  skipReason,
  suiteCommand,
  suiteOf,
  testFiles,
  verdict,
} from './testsFirst';

describe('tests-first: which tests a PR adds (TASK-031)', () => {
  it('keeps only test files, once each, sorted', () => {
    expect(
      testFiles([
        'apps/tv/src/lib/game.ts',
        'apps/tv/src/lib/game.test.ts',
        'apps/admin/src/ui/brand.test.tsx',
        'apps/tv/src/lib/game.test.ts',
        'docs/reports/TASK-031.md',
        '',
      ]),
    ).toEqual(['apps/admin/src/ui/brand.test.tsx', 'apps/tv/src/lib/game.test.ts']);
  });

  it('the first commit may hold only tests and fixtures', () => {
    expect(
      firstCommitProblems([
        'packages/shared/src/tracker.test.ts',
        'functions/src/fixtures/basic.ics',
        'apps/tv/src/lib/fixtures/open-meteo-kingston-gem.json',
      ]),
    ).toEqual([]);
    expect(
      firstCommitProblems([
        'packages/shared/src/tracker.test.ts',
        'packages/shared/src/tracker.ts',
      ]),
    ).toEqual(['packages/shared/src/tracker.ts']);
  });

  it('puts each test in the suite that can run it', () => {
    expect(suiteOf('apps/tv/src/lib/game.test.ts')).toBe('unit');
    expect(suiteOf('firestore/rules.test.ts')).toBe('rules');
    expect(suiteOf('storage/storage.test.ts')).toBe('storage');
    expect(suiteOf('functions/src/handlers.emulator.test.ts')).toBe('functions');
    expect(suiteOf('functions/scripts/trackerParse.test.ts')).toBe('unit');
    expect(
      groupTests([
        'functions/src/sync.emulator.test.ts',
        'apps/tv/src/lib/game.test.ts',
        'firestore/rules.test.ts',
        'packages/shared/src/brand.test.ts',
      ]),
    ).toEqual([
      {
        suite: 'unit',
        files: ['apps/tv/src/lib/game.test.ts', 'packages/shared/src/brand.test.ts'],
      },
      { suite: 'rules', files: ['firestore/rules.test.ts'] },
      { suite: 'functions', files: ['functions/src/sync.emulator.test.ts'] },
    ]);
  });

  it('runs emulator suites inside emulators:exec on demo-tada', () => {
    expect(suiteCommand('unit', ['a.test.ts', 'b.test.ts'])).toEqual([
      'npx',
      'vitest',
      'run',
      'a.test.ts',
      'b.test.ts',
    ]);
    expect(suiteCommand('rules', ['firestore/rules.test.ts'])).toEqual([
      'npx',
      'firebase',
      'emulators:exec',
      '--only',
      'firestore,storage',
      '--project',
      'demo-tada',
      'npx vitest run -c firestore/vitest.config.ts firestore/rules.test.ts',
    ]);
    expect(suiteCommand('storage', ['storage/storage.test.ts']).at(-1)).toBe(
      'npx vitest run -c storage/vitest.config.ts storage/storage.test.ts',
    );
    const fn = suiteCommand('functions', ['functions/src/x.emulator.test.ts']);
    expect(fn).toContain('firestore,auth');
    expect(fn).toContain('demo-tada');
    expect(fn.at(-1)).toBe(
      'npx vitest run -c functions/vitest.emulator.config.ts functions/src/x.emulator.test.ts',
    );
  });
});

describe('tests-first verdicts', () => {
  it('at the first commit every suite must fail', () => {
    expect(verdict('fail', [{ suite: 'unit', passed: false }]).ok).toBe(true);
    const r = verdict('fail', [
      { suite: 'unit', passed: false },
      { suite: 'rules', passed: true },
    ]);
    expect(r.ok).toBe(false);
    expect(r.message).toContain('rules');
  });

  it('at the PR head every suite must pass', () => {
    expect(verdict('pass', [{ suite: 'unit', passed: true }]).ok).toBe(true);
    expect(verdict('pass', [{ suite: 'functions', passed: false }]).ok).toBe(false);
  });

  it('no tests at all is never ok', () => {
    expect(verdict('fail', []).ok).toBe(false);
    expect(verdict('pass', []).ok).toBe(false);
  });
});

describe('the no-tests label counts only when the owner added it', () => {
  const labeled = (login: string, name = 'no-tests') => ({
    event: 'labeled',
    label: { name },
    actor: { login },
  });
  const unlabeled = (login: string) => ({
    event: 'unlabeled',
    label: { name: 'no-tests' },
    actor: { login },
  });

  it('the owner labelled it', () => {
    expect(noTestsApproved([labeled('daniel')], 'daniel')).toBe(true);
  });

  it('the bot (or anyone else) labelled it', () => {
    expect(noTestsApproved([labeled('tada-bot')], 'daniel')).toBe(false);
    // The owner's label was removed, then the bot put it back.
    expect(
      noTestsApproved([labeled('daniel'), unlabeled('daniel'), labeled('tada-bot')], 'daniel'),
    ).toBe(false);
  });

  it('removed or other labels', () => {
    expect(noTestsApproved([labeled('daniel'), unlabeled('tada-bot')], 'daniel')).toBe(false);
    expect(noTestsApproved([labeled('daniel', 'ai-authored')], 'daniel')).toBe(false);
    expect(noTestsApproved([{ event: 'commented' }], 'daniel')).toBe(false);
  });
});

describe('when tests-first skips (TASK-033)', () => {
  const owner = 'daniel';
  const labeled = (login: string) => ({
    event: 'labeled',
    label: { name: 'no-tests' },
    actor: { login },
  });

  it('Dependabot PRs pass by themselves (CI, deps and the AI review still apply)', () => {
    expect(skipReason({ author: 'dependabot[bot]', labels: [], events: [], owner })).toBe(
      'dependabot',
    );
  });

  it("no-tests skips only when the owner added it; anyone else's label fails the check", () => {
    expect(
      skipReason({ author: 'bot', labels: ['no-tests'], events: [labeled(owner)], owner }),
    ).toBe('no-tests');
    expect(
      skipReason({ author: 'bot', labels: ['no-tests'], events: [labeled('bot')], owner }),
    ).toBe('not-approved');
  });

  it('everything else runs the tests', () => {
    expect(skipReason({ author: 'bot', labels: ['ai-authored'], events: [], owner })).toBeNull();
    // A user merely named like Dependabot is not Dependabot.
    expect(skipReason({ author: 'dependabot', labels: [], events: [], owner })).toBeNull();
  });
});
