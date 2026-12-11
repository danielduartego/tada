// The tada-progress hooks against the engine (TASK-042): `claude plugin test .claude/skills/tada-progress`.
// The bar's logic has its CI tests in functions/scripts/tadaProgress.test.ts.
import { expect, mock, test } from 'claude-code/testing';

const TOOL = 'mcp__tada-progress__step';
const BAND = {
  plugin: 'tada-progress',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: true,
    maxRows: 10,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const;

const T0 = Date.parse('2026-12-11T18:00:00Z');

test('a step outside /next is refused, and no bar shows', async ($, on) => {
  mock.clock(on, { now: T0 });
  on('tool.register', (_, e) => ({ value: { tool: `mcp__tada-progress__${e.name}` } }));
  on('session.start', (_, e) => ({ cwd: e.cwd }));
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });

  const r = await $.tool.run({
    tool: TOOL,
    tool_use_id: 'tu1',
    step: 'tests',
    task: 'TASK-042',
    title: 'Mod',
  });
  expect(r.deny).toMatch(/no \/next run/i);

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' });
  expect(await ui.find({ type: 'Text', text: /TASK-042|\/next/ })).toBeUndefined();
  await ui.unmount();
});

test('/next starts the bar; steps move it, on every surface', async ($, on) => {
  const clock = mock.clock(on, { now: T0 });
  on('tool.register', (_, e) => ({ value: { tool: `mcp__tada-progress__${e.name}` } }));
  on('session.start', (_, e) => ({ cwd: e.cwd }));
  on('skill.prompt', (_, e) => ({ text: e.text }));
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });

  await $.skill.prompt({
    skill: 'next',
    text: 'Run the next TaDa task',
    source: 'projectSettings',
  });
  await clock.advance(2_000);

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface });
    expect((await ui.find({ type: 'Text', text: /picking a task/ }))?.text).toMatch(/\/next/);
    await ui.unmount();
  }

  const ok = await $.tool.run({
    tool: TOOL,
    tool_use_id: 'tu2',
    step: 'tests',
    task: 'TASK-042',
    title: 'tada-progress mod',
  });
  expect(ok.deny).toBeUndefined();
  await clock.advance(63_000);
  await $.tool.run({ tool: TOOL, tool_use_id: 'tu3', step: 'checks' });

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface });
    expect((await ui.find({ type: 'Text', text: /TASK-042/ }))?.text).toMatch(/tada-progress mod/);
    expect(await ui.find({ type: 'Text', text: /Checks/ })).toBeDefined();
    expect(await ui.find({ type: 'Text', text: /1m 05s/ })).toBeDefined();
    await ui.unmount();
  }
});

test('a subagent cannot report, and is not offered the tool', async ($, on) => {
  mock.clock(on, { now: T0 });
  on('tool.register', (_, e) => ({ value: { tool: `mcp__tada-progress__${e.name}` } }));
  on('session.start', (_, e) => ({ cwd: e.cwd }));
  on('skill.prompt', (_, e) => ({ text: e.text }));
  on('tool.offer', () => ({ isOffered: true }));
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
  await $.skill.prompt({ skill: 'next', text: 'Run', source: 'projectSettings' });

  const r = await $.tool.run({
    tool: TOOL,
    tool_use_id: 'tu4',
    step: 'tests',
    task: 'TASK-042',
    title: 'Mod',
    agentId: 'a1',
  });
  expect(r.deny).toMatch(/main conversation/);

  const offered = await $.tool.offer({
    tool: TOOL,
    provider: { plugin: 'tada-progress', tier: 'user' },
    for: 'list',
    agentId: 'a1',
  });
  expect(offered.isOffered).toBe(false);
  const main = await $.tool.offer({
    tool: TOOL,
    provider: { plugin: 'tada-progress', tier: 'user' },
    for: 'list',
  });
  expect(main.isOffered).toBe(true);
});

test('PR opened fills the bar and ends the run', async ($, on) => {
  const clock = mock.clock(on, { now: T0 });
  on('tool.register', (_, e) => ({ value: { tool: `mcp__tada-progress__${e.name}` } }));
  on('session.start', (_, e) => ({ cwd: e.cwd }));
  on('skill.prompt', (_, e) => ({ text: e.text }));
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
  await $.skill.prompt({ skill: 'next', text: 'Run', source: 'projectSettings' });
  await $.tool.run({
    tool: TOOL,
    tool_use_id: 'tu5',
    step: 'tests',
    task: 'TASK-042',
    title: 'Mod',
  });
  await clock.advance(600_000);
  await $.tool.run({ tool: TOOL, tool_use_id: 'tu6', step: 'pr' });

  const after = await $.tool.run({ tool: TOOL, tool_use_id: 'tu7', step: 'report' });
  expect(after.deny).toMatch(/no \/next run/i);

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' });
  expect(await ui.find({ type: 'Text', text: /PR opened/ })).toBeDefined();
  expect(await ui.find({ type: 'Text', text: /10m 00s/ })).toBeDefined();
  await ui.unmount();
});

test('/ship (TASK-041): its one developer subagent reports; others cannot', async ($, on) => {
  mock.clock(on, { now: T0 });
  on('tool.register', (_, e) => ({ value: { tool: `mcp__tada-progress__${e.name}` } }));
  on('session.start', (_, e) => ({ cwd: e.cwd }));
  on('skill.prompt', (_, e) => ({ text: e.text }));
  on('tool.offer', () => ({ isOffered: true }));
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
  await $.skill.prompt({ skill: 'ship', text: 'Build', source: 'projectSettings' });

  const offer = (agentId: string) =>
    $.tool.offer({
      tool: TOOL,
      provider: { plugin: 'tada-progress', tier: 'user' },
      for: 'list',
      agentId,
    });
  expect((await offer('dev1')).isOffered).toBe(true);

  const ok = await $.tool.run({
    tool: TOOL,
    tool_use_id: 'tu8',
    step: 'tests',
    task: 'TASK-041',
    title: 'CTO in Claude Code',
    agentId: 'dev1',
  });
  expect(ok.deny).toBeUndefined();
  expect((await offer('dev2')).isOffered).toBe(false);
  const other = await $.tool.run({
    tool: TOOL,
    tool_use_id: 'tu9',
    step: 'checks',
    agentId: 'dev2',
  });
  expect(other.deny).toMatch(/developer subagent/);

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' });
  expect((await ui.find({ type: 'Text', text: /TASK-041/ }))?.text).toMatch(/CTO in Claude Code/);
  await ui.unmount();
});

test('a ship skill from elsewhere starts nothing', async ($, on) => {
  mock.clock(on, { now: T0 });
  on('tool.register', (_, e) => ({ value: { tool: `mcp__tada-progress__${e.name}` } }));
  on('session.start', (_, e) => ({ cwd: e.cwd }));
  on('skill.prompt', (_, e) => ({ text: e.text }));
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
  await $.skill.prompt({ skill: 'ship', text: 'Ship', source: 'bundled' });

  const r = await $.tool.run({
    tool: TOOL,
    tool_use_id: 'tu10',
    step: 'tests',
    task: 'TASK-041',
    title: 'x',
  });
  expect(r.deny).toMatch(/no \/next run/i);
});
