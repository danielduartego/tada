/**
 * TaskTracker sync (TASK-022): reads every docs/tasks/TASK-*.md and its report, adds dates
 * and commits from git, and writes the board to tracker/board. The last step of every ship.
 *
 *   npm run tracker:sync                          # production (mytada), Application Default Credentials
 *   npm run tracker:sync -- --dry                 # print the board, write nothing
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run tracker:sync   # the emulator (demo-tada)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { trackerBoardDoc, type TrackerBoard, type TrackerTask } from '@tada/shared';
import { parseReport, parseTask } from './trackerParse';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
const git = (...args: string[]): string => {
  try {
    return execFileSync('git', args, {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
};
const isCommit = (h: string) => git('cat-file', '-t', h) === 'commit';

function buildBoard(): TrackerBoard {
  const files = readdirSync(join(ROOT, 'docs/tasks'))
    .filter((f) => /^TASK-\d+.*\.md$/.test(f))
    .sort();
  const tasks: TrackerTask[] = files.map((f) => {
    const file = `docs/tasks/${f}`;
    const t = parseTask(f, readFileSync(join(ROOT, file), 'utf8'));
    const reportPath = `docs/reports/${t.id}.md`;
    const hasReport = existsSync(join(ROOT, reportPath));
    const r = hasReport
      ? parseReport(readFileSync(join(ROOT, reportPath), 'utf8'))
      : { summary: '', openQuestions: false, blocked: false, commitCandidates: [] };
    // First commit of the task file; the latest commit that set "Status: done".
    const created = git('log', '--diff-filter=A', '--format=%aI', '--', file)
      .split('\n')
      .filter(Boolean)
      .pop();
    const done =
      t.status === 'done'
        ? git('log', '-1', '--format=%aI', '-G', '^Status: done', '--', file)
        : '';
    return {
      ...t,
      file,
      report: hasReport ? reportPath : null,
      createdAt: created || null,
      doneAt: done || null,
      commits: r.commitCandidates.filter(isCommit),
      openQuestions: r.openQuestions,
      blocked: r.blocked,
      summary: r.summary,
    };
  });
  return { tasks, syncedAt: new Date().toISOString() };
}

const board = buildBoard();
const counts = board.tasks.reduce<Record<string, number>>(
  (n, t) => ({ ...n, [t.status]: (n[t.status] ?? 0) + 1 }),
  {},
);
console.log(`TaskTracker: ${board.tasks.length} tasks`, counts);

if (process.argv.includes('--dry')) {
  for (const t of board.tasks)
    console.log(
      `${t.id} ${t.status.padEnd(11)} ${t.doneAt?.slice(0, 10) ?? '          '} ${t.commits.length} commits ${t.openQuestions ? '?' : ' '} ${t.title}`,
    );
  process.exit(0);
}

const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = emulator ? (process.env.GCLOUD_PROJECT ?? 'demo-tada') : 'mytada';
initializeApp(emulator ? { projectId } : { projectId, credential: applicationDefault() });
await getFirestore().doc(trackerBoardDoc()).set(board);
console.log(`Wrote ${trackerBoardDoc()} on ${projectId}${emulator ? ' (emulator)' : ''}.`);
