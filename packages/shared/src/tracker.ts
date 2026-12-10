/**
 * TaskTracker (TASK-022): Daniel's private board of every task in docs/tasks/, synced by
 * `npm run tracker:sync` into the top-level doc tracker/board (readable only with the
 * `tracker: true` claim). Pure types and board helpers for the page and the sync script.
 */

export const TASK_STATUSES = [
  'postponed',
  'ready',
  'in-progress',
  'in-review',
  'blocked',
  'done',
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** The board's columns, left to right. */
export const TRACKER_COLUMNS: readonly { status: TaskStatus; label: string }[] = [
  { status: 'postponed', label: 'Postponed' },
  { status: 'ready', label: 'Ready' },
  { status: 'in-progress', label: 'In progress' },
  // TASK-031: the PR is open, waiting for Daniel's review and merge.
  { status: 'in-review', label: 'In review' },
  { status: 'blocked', label: 'Blocked' },
  { status: 'done', label: 'Done' },
];

export const isTaskStatus = (s: unknown): s is TaskStatus =>
  typeof s === 'string' && (TASK_STATUSES as readonly string[]).includes(s);

export interface TrackerTask {
  /** 22 */
  number: number;
  /** "TASK-022" */
  id: string;
  title: string;
  status: TaskStatus;
  /** The Deploy line ("auto", "rules, admin, tv"). */
  deploy: string;
  /** The Spec line. */
  spec: string;
  /** Repo paths: docs/tasks/TASK-022-….md, and docs/reports/TASK-022.md when there is one. */
  file: string;
  report: string | null;
  /** ISO times from git: the task file's first commit, and the commit that set it done. */
  createdAt: string | null;
  doneAt: string | null;
  /** Commit hashes the report names (checked against git). */
  commits: string[];
  /** The report has a "Questions" section with something in it. */
  openQuestions: boolean;
  /** The report has a "Blocked" section. */
  blocked: boolean;
  /** The report's first lines, plain text ('' without a report). */
  summary: string;
}

export interface TrackerBoard {
  tasks: TrackerTask[];
  /** ISO time of the last sync. */
  syncedAt: string;
}

/** Tasks matching `query` (id, number, title, spec, deploy or summary), optionally without Done. */
export function filterTasks(
  tasks: readonly TrackerTask[],
  query: string,
  hideDone: boolean,
): TrackerTask[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return tasks.filter((t) => {
    if (hideDone && t.status === 'done') return false;
    const hay = `${t.id} ${t.number} ${t.title} ${t.spec} ${t.deploy} ${t.summary}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** Tasks per column, each column in task order (Done newest first). */
export function boardColumns(
  tasks: readonly TrackerTask[],
): { status: TaskStatus; label: string; tasks: TrackerTask[] }[] {
  return TRACKER_COLUMNS.map((c) => ({
    ...c,
    tasks: tasks
      .filter((t) => t.status === c.status)
      .sort((a, b) => (c.status === 'done' ? b.number - a.number : a.number - b.number)),
  }));
}

/** The done task finished last (by its done date, then its number). */
function latestDone(tasks: readonly TrackerTask[]): TrackerTask | undefined {
  return tasks
    .filter((t) => t.status === 'done')
    .sort((a, b) => (a.doneAt ?? '').localeCompare(b.doneAt ?? '') || a.number - b.number)
    .at(-1);
}

/**
 * The "?" marker (CTO, TASK-023): the CTO answers each report's questions before writing
 * the next task, so only the latest done task can still be waiting (if its report asks
 * something), plus every blocked task, and a task in review whose report asks something
 * (TASK-031). Older done tasks never show it.
 */
export function needsAnswer(task: TrackerTask, tasks: readonly TrackerTask[]): boolean {
  if (task.status === 'blocked') return true;
  if (task.status === 'in-review') return task.openQuestions;
  return task.status === 'done' && task.openQuestions && latestDone(tasks)?.id === task.id;
}

/**
 * A task's commit on GitHub (TASK-033): TASK-001 to 027 were built before the public repo
 * (TASK-028), so their commits live in the private archive.
 */
export function commitUrl(taskNumber: number, hash: string): string {
  const repo = taskNumber <= 27 ? 'tada-archive' : 'tada';
  return `https://github.com/danielduartego/${repo}/commit/${hash}`;
}
