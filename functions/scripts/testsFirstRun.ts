/**
 * The `tests-first` PR check's runner (TASK-031), used by .github/workflows/tests-first.yml.
 *
 *   tsx functions/scripts/testsFirstRun.ts first-commit <files-in-first-commit.txt>
 *       fails when the first commit holds anything but tests (and test data) or no tests
 *   tsx functions/scripts/testsFirstRun.ts run fail|pass <dir> <tests.txt>
 *       runs the listed tests in checkout <dir>; ok when every suite failed (fail) or passed
 *   tsx functions/scripts/testsFirstRun.ts skip <events.json> <owner> <author> <labels,csv>
 *       prints skip=true for Dependabot or the owner's no-tests; fails for anyone else's no-tests
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  firstCommitProblems,
  groupTests,
  skipReason,
  suiteCommand,
  testFiles,
  verdict,
  type IssueEvent,
} from './testsFirst';

const lines = (file: string) => readFileSync(file, 'utf8').split('\n').filter(Boolean);
const done = (ok: boolean, message: string): never => {
  console.log(ok ? `✓ ${message}` : `::error title=tests-first::${message}`);
  process.exit(ok ? 0 : 1);
};

const [mode, ...args] = process.argv.slice(2);

if (mode === 'first-commit') {
  const paths = lines(args[0]!);
  const bad = firstCommitProblems(paths);
  if (bad.length)
    done(
      false,
      `The PR's first commit must hold only the new or changed tests; it also changes ${bad.join(', ')}.`,
    );
  if (testFiles(paths).length === 0)
    done(false, "The PR's first commit has no tests. Add tests first, or ask Daniel for no-tests.");
  done(true, `First commit: ${testFiles(paths).join(', ')}`);
}

if (mode === 'run') {
  const [expected, dir, list] = args as ['fail' | 'pass', string, string];
  const files = lines(list).filter((f) => existsSync(join(dir, f)));
  const results = groupTests(files).map(({ suite, files }) => {
    const [cmd, ...rest] = suiteCommand(suite, files);
    console.log(`\n== ${suite}: ${files.join(' ')}`);
    const r = spawnSync(cmd!, rest, { cwd: dir, stdio: 'inherit' });
    console.log(`== ${suite}: ${r.status === 0 ? 'passed' : 'failed'}`);
    return { suite, passed: r.status === 0 };
  });
  const v = verdict(expected, results);
  done(v.ok, v.message);
}

if (mode === 'skip') {
  const [eventsFile, owner, author, labels] = args as [string, string, string, string];
  const events = (JSON.parse(readFileSync(eventsFile, 'utf8')) as IssueEvent[][]).flat();
  const why = skipReason({ author, labels: labels.split(',').filter(Boolean), events, owner });
  if (why === 'not-approved') done(false, 'no-tests counts only when Daniel adds it.');
  if (why && process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'skip=true\n');
  done(
    true,
    why === 'dependabot'
      ? 'Dependabot PR: no tests to write.'
      : why
        ? 'no-tests was added by the owner.'
        : 'Runs the tests.',
  );
}

console.error('Usage: testsFirstRun.ts first-commit|run|skip …');
process.exit(2);
