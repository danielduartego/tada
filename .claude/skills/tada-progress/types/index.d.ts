// tada-progress's $.state contract (TASK-042). `ProgressRun` mirrors `Run` in
// hooks/progress.ts, which stays import-free so the repo's tsc and vitest can load it.
export type ProgressStep = 'tests' | 'implementing' | 'checks' | 'report' | 'pr';

export type ProgressRun = {
  startedAt: number;
  via: 'next' | 'ship';
  agentId: string | null;
  task: string | null;
  title: string | null;
  step: ProgressStep | null;
  endedAt: number | null;
};

declare module 'claude-code' {
  interface PluginState {
    'tada-progress': { run: ProgressRun | null; now: number };
  }
}
