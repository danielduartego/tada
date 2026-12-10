/**
 * The `tests-first` PR check (TASK-031), pure parts. The PR's first commit holds only the new
 * or changed tests; those tests must fail there and pass at the PR head. testsFirstRun.ts runs
 * them; .github/workflows/tests-first.yml decides the commits and the no-tests label.
 */

export type Suite = 'unit' | 'rules' | 'storage' | 'functions';
const SUITES: readonly Suite[] = ['unit', 'rules', 'storage', 'functions'];

const TEST = /\.test\.tsx?$/;
/** What the first commit may contain besides tests: recorded inputs the tests read. */
const TEST_DATA = [/\/fixtures\//, /\/__snapshots__\//];

/** The test files among changed paths, once each, sorted. */
export function testFiles(paths: readonly string[]): string[] {
  return [...new Set(paths.map((p) => p.trim()).filter((p) => TEST.test(p)))].sort();
}

/** Files in the first commit that aren't tests or test data (it must be tests alone). */
export function firstCommitProblems(paths: readonly string[]): string[] {
  return paths
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((p) => !TEST.test(p) && !TEST_DATA.some((re) => re.test(p)));
}

/** Which suite runs a test file: the rules and functions tests need emulators. */
export function suiteOf(path: string): Suite {
  if (/\.emulator\.test\.tsx?$/.test(path)) return 'functions';
  if (path.startsWith('firestore/')) return 'rules';
  if (path.startsWith('storage/')) return 'storage';
  return 'unit';
}

export function groupTests(paths: readonly string[]): { suite: Suite; files: string[] }[] {
  const files = testFiles(paths);
  return SUITES.map((suite) => ({
    suite,
    files: files.filter((f) => suiteOf(f) === suite),
  })).filter((g) => g.files.length > 0);
}

const EMULATED: Record<Exclude<Suite, 'unit'>, { only: string; config: string }> = {
  rules: { only: 'firestore,storage', config: 'firestore/vitest.config.ts' },
  storage: { only: 'firestore,storage', config: 'storage/vitest.config.ts' },
  functions: { only: 'firestore,auth', config: 'functions/vitest.emulator.config.ts' },
};

/** The command (argv) that runs these files, from the repo root; emulators on demo-tada. */
export function suiteCommand(suite: Suite, files: readonly string[]): string[] {
  if (suite === 'unit') return ['npx', 'vitest', 'run', ...files];
  const { only, config } = EMULATED[suite];
  return [
    'npx',
    'firebase',
    'emulators:exec',
    '--only',
    only,
    '--project',
    'demo-tada',
    `npx vitest run -c ${config} ${files.join(' ')}`,
  ];
}

/** First commit: every suite must fail. PR head: every suite must pass. */
export function verdict(
  expected: 'fail' | 'pass',
  results: readonly { suite: Suite; passed: boolean }[],
): { ok: boolean; message: string } {
  if (results.length === 0) return { ok: false, message: 'No tests ran.' };
  if (expected === 'fail') {
    const passed = results.filter((r) => r.passed).map((r) => r.suite);
    return passed.length
      ? {
          ok: false,
          message: `These tests already pass before the change (${passed.join(', ')}): they don't test it.`,
        }
      : { ok: true, message: 'The new tests fail before the change, as they should.' };
  }
  const failed = results.filter((r) => !r.passed).map((r) => r.suite);
  return failed.length
    ? { ok: false, message: `The new tests fail at the PR head (${failed.join(', ')}).` }
    : { ok: true, message: 'The new tests pass at the PR head.' };
}

export interface IssueEvent {
  event: string;
  label?: { name: string };
  actor?: { login: string } | null;
}

/** `no-tests` counts only if its latest add or remove was the owner adding it. */
export function noTestsApproved(events: readonly IssueEvent[], owner: string): boolean {
  const last = events
    .filter(
      (e) => (e.event === 'labeled' || e.event === 'unlabeled') && e.label?.name === 'no-tests',
    )
    .at(-1);
  return last?.event === 'labeled' && last.actor?.login === owner;
}

/**
 * Whether tests-first skips this PR (TASK-033): Dependabot's PRs have no tests to write (CI,
 * deps and the AI review still apply), and `no-tests` counts only when the owner added it.
 * 'not-approved' means someone else added no-tests: the check fails.
 */
export function skipReason(pr: {
  author: string;
  labels: readonly string[];
  events: readonly IssueEvent[];
  owner: string;
}): 'dependabot' | 'no-tests' | 'not-approved' | null {
  if (pr.author === 'dependabot[bot]') return 'dependabot';
  if (!pr.labels.includes('no-tests')) return null;
  return noTestsApproved(pr.events, pr.owner) ? 'no-tests' : 'not-approved';
}
