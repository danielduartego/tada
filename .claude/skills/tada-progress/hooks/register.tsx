// tada-progress (TASK-042): a progress bar above the prompt while /next runs.
//
// Only the repo's own /next or /ship starts a run (`skill.prompt` from projectSettings).
// The main conversation reports steps through the one tool this mod registers; in a /ship
// run (TASK-041), so does the one developer subagent the CTO session starts. It uses no
// network, shell, files, models or other tools: docs/security/AGENT-POLICY.md, enforced by
// functions/scripts/tadaProgress.test.ts. The bar's logic is pure, in ./progress.ts.
import { atom, read, update } from 'claude-code';
import type { EngineInterface, Register, Timer } from 'claude-code';

import type { ProgressRun } from '../types';
import {
  STEPS,
  STEP_LABELS,
  TOOL_NAME,
  applyStep,
  endIfEmpty,
  mayOffer,
  progressView,
  startRun,
} from './progress';

/** The /next run on screen, or null. */
const runAtom = atom({ plugin: 'tada-progress', key: 'run' } as const, null);
/** Moved once a second while a run is live, so the elapsed time redraws. */
const nowAtom = atom({ plugin: 'tada-progress', key: 'now' } as const, 0);

const DESCRIPTION = [
  'Reports the step /next is on to the progress bar above the prompt.',
  'Only for /next (.claude/commands/next.md), also when /ship runs it in the developer subagent; refused at any other time.',
  'The first call names the task: { step: "tests", task: "TASK-NNN", title }.',
  `Then { step } for each of: ${STEPS.join(', ')}. "pr" ends the run.`,
].join(' ');

// The live run's ticker; module state, so a reload (which re-runs this file) starts clean.
let ticker: Timer | null = null;

function stopTicking() {
  ticker?.cancel();
  ticker = null;
}

function startTicking($: EngineInterface) {
  stopTicking();
  ticker = $.clock.every(1000, () => {
    void $.clock.now().then((t) => update($, nowAtom, () => t));
  });
}

async function setRun($: EngineInterface, run: ProgressRun | null) {
  await update($, runAtom, () => run);
  await update($, nowAtom, () => run?.endedAt ?? run?.startedAt ?? 0);
  if (run === null || run.endedAt !== null) stopTicking();
}

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    await $.tool.register({
      name: 'step',
      description: DESCRIPTION,
      isDeferred: false,
      isReadOnly: true,
      title: 'tada progress',
      inputSchema: {
        type: 'object',
        properties: {
          step: { type: 'string', enum: [...STEPS] },
          task: { type: 'string', pattern: '^TASK-\\d{3}$' },
          title: { type: 'string', minLength: 1, maxLength: 80 },
        },
        required: ['step'],
        additionalProperties: false,
      },
    });
    // A reload keeps $.state, not timers: tick again for a live run.
    const run = await read($, runAtom);
    if (run !== null && run.endedAt === null) startTicking($);

    return next(e);
  });

  // /next, the repo's own command, starts a run. Nothing else does.
  on('skill.prompt', { skill: 'next' }, async ($, e, next) => {
    if (e.source === 'projectSettings') {
      await setRun($, startRun(await $.clock.now()));
      startTicking($);
    }

    return next(e);
  });

  // /ship (TASK-041), the repo's own command, starts a run that its developer subagent reports.
  on('skill.prompt', { skill: 'ship' }, async ($, e, next) => {
    if (e.source === 'projectSettings') {
      await setRun($, startRun(await $.clock.now(), 'ship'));
      startTicking($);
    }

    return next(e);
  });

  // Subagents are shown the tool only in a /ship run, and only the one bound to it.
  on('tool.offer', { tool: TOOL_NAME }, async ($, e, next) =>
    mayOffer(await read($, runAtom), e.agentId, await $.clock.now())
      ? next(e)
      : { isOffered: false },
  ).catch(() => ({ isOffered: false }));

  on('tool.run', { tool: TOOL_NAME }, async ($, e, next) => {
    const now = await $.clock.now();
    const input = e as unknown as Record<string, unknown>;
    const r = applyStep(
      await read($, runAtom),
      { step: input.step, task: input.task, title: input.title },
      { agentId: e.agentId, pluginId: next.origin.pluginId },
      now,
    );
    if ('error' in r) return { deny: r.error };

    await setRun($, r.run);
    const label = r.run.step === null ? '' : STEP_LABELS[r.run.step];

    // The engine takes a string (or content blocks) as a tool's result, not an object.
    return { result: `Progress: ${r.run.task} ${label}` };
  }).catch(($, e, next) =>
    next.called ? next(e) : { deny: 'tada-progress could not record the step.' },
  );

  // A /next that found no ready task leaves no bar.
  on('turn.complete', async ($, e, next) => {
    const run = await read($, runAtom);
    const kept = endIfEmpty(run);
    if (kept !== run) await setRun($, kept);

    return next(e);
  });

  // A finished run's bar stays until the next prompt.
  on('prompt.submit', async ($, e, next) => {
    const run = await read($, runAtom);
    if (run !== null && run.endedAt !== null) await setRun($, null);

    return next(e);
  });

  on('session.end', async ($, e, next) => {
    await setRun($, null);

    return next(e);
  });

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const run = await read($, runAtom);
    const ticked = await read($, nowAtom);
    if (run === null || e.props.hasSurvey) return next(e);

    const v = progressView(run, Math.max(ticked, await $.clock.now()));
    const { Box, Text } = $.ui.resolve(e);
    const bar = '■'.repeat(v.done) + '□'.repeat(v.total - v.done);

    return (
      <Box flexDirection="column">
        <Box flexDirection="row" gap={1}>
          <Text bold>{v.label}</Text>
          <Text color={v.isOver ? 'success' : 'claude'}>
            {bar} {v.done}/{v.total}
          </Text>
          <Text dimColor>{v.elapsed}</Text>
        </Box>
        <Box flexDirection="row" gap={2}>
          {v.steps.map((s) => (
            <Text
              color={s.state === 'done' ? 'success' : s.state === 'current' ? 'claude' : 'inactive'}
              bold={s.state === 'current'}
            >
              {s.state === 'done' ? '✓' : s.state === 'current' ? '▸' : '○'} {s.label}
            </Text>
          ))}
        </Box>
      </Box>
    );
  });
};
