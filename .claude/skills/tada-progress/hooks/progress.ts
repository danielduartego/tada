/**
 * The tada-progress bar's logic (TASK-041), pure: no engine, no I/O. register.tsx wires it
 * to the engine; functions/scripts/tadaProgress.test.ts tests it in CI. Keep this file free
 * of imports, so the repo's tsc and vitest can load it as plain TypeScript.
 */

/** The steps of a /next run, in order (.claude/commands/next.md reports each). */
export const STEPS = ['tests', 'implementing', 'checks', 'report', 'pr'] as const;
export type Step = (typeof STEPS)[number];

export const STEP_LABELS: Record<Step, string> = {
  tests: 'Tests first',
  implementing: 'Implementing',
  checks: 'Checks',
  report: 'Report',
  pr: 'PR opened',
};

/** The one tool the mod registers, as the model sees it. */
export const TOOL_NAME = 'mcp__tada-progress__step';

/** A run older than this takes no more steps (a /next left behind in a long session). */
export const MAX_RUN_MS = 4 * 60 * 60_000;

const TASK_ID = /^TASK-\d{3}$/;
const TITLE_MAX = 80;

/** One /next run. Kept in the session's `$.state` (types/index.d.ts mirrors it). */
export interface Run {
  startedAt: number;
  task: string | null;
  title: string | null;
  step: Step | null;
  /** When `pr` was reported: the run is over and the time stops. */
  endedAt: number | null;
}

/** Who made the call: only the main conversation (no agent, no other mod) may report. */
export interface Caller {
  agentId?: string;
  pluginId?: string;
}

export type StepResult = { run: Run } | { error: string };

/** /next was typed: a new run, with no task yet. */
export const startRun = (now: number): Run => ({
  startedAt: now,
  task: null,
  title: null,
  step: null,
  endedAt: null,
});

const isActive = (run: Run | null, now: number): run is Run =>
  run !== null && run.endedAt === null && now - run.startedAt <= MAX_RUN_MS;

/** Control characters (a terminal escape's ESC included) out, whitespace collapsed, trimmed. */
const cleanTitle = (s: string): string =>
  s
    .replace(/\s+/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .trim();

/**
 * One reported step. The first names the task and title; the task never changes in a run.
 * Any known step may follow (back to implementing after failed checks); `pr` ends the run.
 */
export function applyStep(
  run: Run | null,
  input: Record<string, unknown>,
  caller: Caller,
  now: number,
): StepResult {
  if (caller.agentId !== undefined || caller.pluginId !== undefined)
    return { error: 'Only the main conversation running /next may report progress.' };
  if (!isActive(run, now)) return { error: 'No /next run is active: only /next reports progress.' };

  const step = input.step;
  if (typeof step !== 'string' || !(STEPS as readonly string[]).includes(step))
    return { error: `step must be one of: ${STEPS.join(', ')}.` };

  let { task, title } = run;
  if (input.task !== undefined) {
    if (typeof input.task !== 'string' || !TASK_ID.test(input.task))
      return { error: 'task must look like TASK-NNN.' };
    if (task !== null && input.task !== task)
      return { error: `This run is ${task}; a new task needs a new /next.` };
    task = input.task;
  }
  if (input.title !== undefined) {
    const t = typeof input.title === 'string' ? cleanTitle(input.title) : '';
    if (t.length === 0 || t.length > TITLE_MAX)
      return { error: `title must be 1–${TITLE_MAX} characters.` };
    title = t;
  }
  if (task === null || title === null)
    return { error: 'The first step needs the task and title (task: "TASK-NNN", title).' };

  return {
    run: { ...run, task, title, step: step as Step, endedAt: step === 'pr' ? now : null },
  };
}

/** At the end of a /next turn: a run that never named a task (no ready task) leaves no bar. */
export const endIfEmpty = (run: Run | null): Run | null =>
  run !== null && run.task === null ? null : run;

/** "42s", "3m 05s", "1h 02m". */
export function formatElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s}s`;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (s < 3600) return `${Math.floor(s / 60)}m ${pad(s % 60)}s`;
  return `${Math.floor(s / 3600)}h ${pad(Math.floor((s % 3600) / 60))}m`;
}

export interface ProgressView {
  label: string;
  steps: { id: Step; label: string; state: 'done' | 'current' | 'todo' }[];
  /** Steps finished: those before the current one, all five once the PR is open. */
  done: number;
  total: number;
  elapsed: string;
  isOver: boolean;
}

/** What the bar shows for a run at `now`. */
export function progressView(run: Run, now: number): ProgressView {
  const isOver = run.endedAt !== null;
  const at = run.step === null ? -1 : STEPS.indexOf(run.step);
  const steps = STEPS.map((id, i) => ({
    id,
    label: STEP_LABELS[id],
    state: (isOver || i < at ? 'done' : i === at ? 'current' : 'todo') as
      'done' | 'current' | 'todo',
  }));
  return {
    label: run.task === null ? '/next: picking a task' : `${run.task} ${run.title ?? ''}`.trim(),
    steps,
    done: steps.filter((s) => s.state === 'done').length,
    total: STEPS.length,
    elapsed: formatElapsed((run.endedAt ?? now) - run.startedAt),
    isOver,
  };
}
