/**
 * The tada-progress mod (TASK-041): a progress bar above the prompt for /next. The bar's
 * logic is pure (`.claude/skills/tada-progress/hooks/progress.ts`) and tested here in CI;
 * the hooks themselves are tested by `claude plugin test .claude/skills/tada-progress`.
 * This file also holds the mod to its policy (docs/security/AGENT-POLICY.md): no network,
 * no shell, no files, no other tools, and only /next reports to it.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  MAX_RUN_MS,
  STEPS,
  TOOL_NAME,
  applyStep,
  endIfEmpty,
  formatElapsed,
  progressView,
  startRun,
} from '../../.claude/skills/tada-progress/hooks/progress';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
const MOD = '.claude/skills/tada-progress';
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

const T0 = Date.parse('2026-12-11T18:00:00Z');
const MAIN = {}; // the main conversation: no agentId, no plugin
const first = { step: 'tests', task: 'TASK-041', title: 'tada-progress mod' };

/** A run with the task set, at `T0 + ms`. */
function started(ms = 60_000) {
  const r = applyStep(startRun(T0), first, MAIN, T0 + ms);
  if ('error' in r) throw new Error(r.error);
  return r.run;
}

describe('a /next run', () => {
  it('starts with no task, then the first step names it', () => {
    const run = startRun(T0);
    expect(run).toEqual({ startedAt: T0, task: null, title: null, step: null, endedAt: null });
    expect(progressView(run, T0 + 5_000)).toEqual({
      label: '/next: picking a task',
      steps: STEPS.map((id) => ({ id, label: expect.any(String), state: 'todo' })),
      done: 0,
      total: 5,
      elapsed: '5s',
      isOver: false,
    });
    expect(started()).toMatchObject({
      task: 'TASK-041',
      title: 'tada-progress mod',
      step: 'tests',
    });
  });

  it('shows the five steps, the current one and the time', () => {
    let run = started();
    const r = applyStep(run, { step: 'checks' }, MAIN, T0 + 185_000);
    if ('error' in r) throw new Error(r.error);
    run = r.run;
    const v = progressView(run, T0 + 185_000);
    expect(v.label).toBe('TASK-041 tada-progress mod');
    expect(v.steps.map((s) => [s.label, s.state])).toEqual([
      ['Tests first', 'done'],
      ['Implementing', 'done'],
      ['Checks', 'current'],
      ['Report', 'todo'],
      ['PR opened', 'todo'],
    ]);
    expect(v.done).toBe(2);
    expect(v.elapsed).toBe('3m 05s');
  });

  it('may go back a step (checks failed, implementing again)', () => {
    const at = applyStep(started(), { step: 'checks' }, MAIN, T0 + 1);
    if ('error' in at) throw new Error(at.error);
    const back = applyStep(at.run, { step: 'implementing' }, MAIN, T0 + 2);
    expect('run' in back && back.run.step).toBe('implementing');
  });

  it('PR opened ends the run: the bar is full and the time stops', () => {
    const r = applyStep(started(), { step: 'pr' }, MAIN, T0 + 600_000);
    if ('error' in r) throw new Error(r.error);
    expect(r.run.endedAt).toBe(T0 + 600_000);
    const v = progressView(r.run, T0 + 3_600_000);
    expect(v).toMatchObject({ done: 5, elapsed: '10m 00s', isOver: true });
    expect(v.steps.every((s) => s.state === 'done')).toBe(true);
    expect(applyStep(r.run, { step: 'report' }, MAIN, T0 + 600_001)).toEqual({
      error: expect.stringMatching(/no \/next run/i),
    });
  });

  it('a /next that found no ready task leaves no bar when its turn ends', () => {
    expect(endIfEmpty(startRun(T0))).toBeNull();
    const run = started();
    expect(endIfEmpty(run)).toBe(run);
  });
});

describe('only /next reports, and only well-formed steps', () => {
  it('refuses a step with no /next run, or one older than the limit', () => {
    expect(applyStep(null, first, MAIN, T0)).toEqual({
      error: expect.stringMatching(/no \/next run/i),
    });
    expect(applyStep(startRun(T0), first, MAIN, T0 + MAX_RUN_MS + 1)).toEqual({
      error: expect.stringMatching(/no \/next run/i),
    });
    expect(MAX_RUN_MS).toBe(4 * 60 * 60_000);
  });

  it('refuses subagents and other mods', () => {
    expect(applyStep(startRun(T0), first, { agentId: 'a1' }, T0)).toEqual({
      error: expect.stringMatching(/main conversation/),
    });
    expect(applyStep(startRun(T0), first, { pluginId: 'other@x' }, T0)).toEqual({
      error: expect.stringMatching(/main conversation/),
    });
  });

  it('needs the task and title first, and never changes task mid-run', () => {
    const run = startRun(T0);
    expect(applyStep(run, { step: 'tests' }, MAIN, T0)).toEqual({
      error: expect.stringMatching(/task and title/),
    });
    expect(applyStep(run, { ...first, task: 'TASK-40' }, MAIN, T0)).toEqual({
      error: expect.stringMatching(/TASK-NNN/),
    });
    expect(applyStep(run, { ...first, task: 'task-040' }, MAIN, T0)).toHaveProperty('error');
    expect(applyStep(run, { ...first, title: ' ' }, MAIN, T0)).toHaveProperty('error');
    expect(applyStep(run, { ...first, title: 'x'.repeat(81) }, MAIN, T0)).toHaveProperty('error');
    expect(applyStep(started(), { step: 'checks', task: 'TASK-042' }, MAIN, T0)).toEqual({
      error: expect.stringMatching(/TASK-041/),
    });
  });

  it('cleans the title: control characters and escapes are dropped', () => {
    const r = applyStep(
      startRun(T0),
      { ...first, title: '  Weather\u001b[31m fixes\n\t ' },
      MAIN,
      T0,
    );
    expect('run' in r && r.run.title).toBe('Weather[31m fixes');
  });

  it('refuses unknown steps and wrong types', () => {
    for (const step of ['deploy', 'merge', '', 3, null, undefined, 'Tests'])
      expect(applyStep(started(), { step }, MAIN, T0), String(step)).toEqual({
        error: expect.stringMatching(/step must be one of/),
      });
    expect(applyStep(startRun(T0), { ...first, title: 42 }, MAIN, T0)).toHaveProperty('error');
  });
});

describe('formatElapsed', () => {
  it('reads seconds, minutes and hours', () => {
    expect(formatElapsed(0)).toBe('0s');
    expect(formatElapsed(59_999)).toBe('59s');
    expect(formatElapsed(60_000)).toBe('1m 00s');
    expect(formatElapsed(3_599_000)).toBe('59m 59s');
    expect(formatElapsed(3_720_000)).toBe('1h 02m');
    expect(formatElapsed(-5)).toBe('0s');
  });
});

describe('the mod keeps to its policy (AGENT-POLICY.md)', () => {
  const files = readdirSync(join(ROOT, MOD, 'hooks'));
  const code = files
    .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f))
    .map((f) => [f, read(`${MOD}/hooks/${f}`)] as const);

  it('has only its hooks, the bar logic and its tests', () => {
    expect(files.sort()).toEqual([
      'hooks.json',
      'progress.test.tsx',
      'progress.ts',
      'register.tsx',
    ]);
    expect(JSON.parse(read(`${MOD}/hooks/hooks.json`))).toEqual({ modules: ['./register.tsx'] });
    const manifest = JSON.parse(read(`${MOD}/.claude-plugin/plugin.json`)) as Record<
      string,
      unknown
    >;
    expect(manifest.name).toBe('tada-progress');
    expect(Object.keys(manifest).sort()).toEqual(['description', 'name', 'types', 'version']);
  });

  it('never reaches the network, a shell, files, models or other tools', () => {
    const FORBIDDEN = [
      /\$\.network\b/,
      /\$\.process\b/,
      /\$\.fs\b/,
      /\$\.model\b/,
      /\$\.mcp\b/,
      /\$\.agent\b/,
      /\$\.tool\.call\b/,
      /\$\.prompt\.submit\b/,
      /\bfetch\s*\(/,
      /\bWebSocket\b/,
      /\bXMLHttpRequest\b/,
      /\bimport\s*\(/,
      /'engine\.create'/,
    ];
    expect(code.length).toBe(2);
    for (const [file, src] of code)
      for (const bad of FORBIDDEN) expect(src, `${file} ${bad}`).not.toMatch(bad);
  });

  it('registers one tool, served only for /next', () => {
    expect(TOOL_NAME).toBe('mcp__tada-progress__step');
    const register = read(`${MOD}/hooks/register.tsx`);
    expect(register).toMatch(/'skill\.prompt',\s*\{\s*skill: 'next'\s*\}/);
    expect(register.match(/\$\.tool\.register\(/g)).toHaveLength(1);
    expect(register).toMatch(/'tool\.offer'/);
  });

  it('/next reports every step, and the policy explains the mod', () => {
    const next = read('.claude/commands/next.md');
    expect(next).toContain(TOOL_NAME);
    for (const step of STEPS) expect(next, step).toContain(`step: '${step}'`);
    const policy = read('docs/security/AGENT-POLICY.md');
    expect(policy).toContain('tada-progress');
    expect(policy).toContain(TOOL_NAME);
  });

  it('the types the engine lays in the mod are never committed', () => {
    expect(read('.gitignore')).toMatch(
      /^\.claude\/skills\/tada-progress\/\.claude-plugin\/types\/$/m,
    );
  });
});
