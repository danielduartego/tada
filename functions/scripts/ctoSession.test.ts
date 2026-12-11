/**
 * The CTO inside Claude Code (TASK-041): a `/cto` session plans with Daniel, and after his
 * "go" or "ship it", `/ship` runs the next ready task in a `developer` subagent with a fresh
 * context and the same allowlist. The planner and the builder stay separate; neither merges.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

/** A markdown file's YAML front matter, as flat `key: value` pairs. */
function frontMatter(text: string): Record<string, string> {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) return {};
  return Object.fromEntries(
    m[1]!
      .split('\n')
      .map((l) => /^([a-zA-Z-]+):\s*(.*)$/.exec(l))
      .filter((x): x is RegExpExecArray => x !== null)
      .map((x) => [x[1]!, x[2]!.trim()]),
  );
}

/** The go-ahead rule: only Daniel's own "go" or "ship it" starts a build. */
const GO_RULE = /only after Daniel writes "go" or "ship it"/i;

describe('docs/notes/cto.md: the CTO role (TASK-041)', () => {
  const note = () => read('docs/notes/cto.md');

  it('says what the CTO does', () => {
    const n = note();
    expect(n).toMatch(/^# CTO/);
    for (const duty of [
      'docs/tasks/',
      'docs/STATUS.md',
      'reports',
      'pull request',
      'next task', // answers the developer's questions in the next task
    ])
      expect(n, duty).toContain(duty);
  });

  it('never approves or merges, and builds only after Daniel says go', () => {
    const n = note();
    expect(n).toMatch(/never approves? or merges?/i);
    expect(n).toMatch(GO_RULE);
    expect(n).toContain('/ship');
    expect(n).toContain('developer');
  });

  it('keeps the planner and the builder separate, with the gates unchanged', () => {
    const n = note();
    expect(n).toMatch(/fresh context/i);
    expect(n).toMatch(/branch protection/i);
    expect(n).toMatch(/bot/i);
  });

  it('documents the phone flow', () => {
    const n = note();
    expect(n).toContain('claude remote-control');
    expect(n).toMatch(/Desktop.*Code tab/);
    expect(n).toMatch(/Claude app › Code/);
    expect(n).toContain('/cto');
  });
});

describe('/cto (TASK-041)', () => {
  it('loads the role, the latest 15 status entries and the task README', () => {
    const cmd = read('.claude/commands/cto.md');
    expect(cmd).toContain('docs/notes/cto.md');
    expect(cmd).toContain('docs/STATUS.md');
    expect(cmd).toMatch(/latest 15 entries/i);
    expect(cmd).toContain('docs/tasks/README.md');
    expect(cmd).toMatch(GO_RULE);
    expect(cmd).toMatch(/never approves? or merges?/i);
  });
});

describe('/ship (TASK-041)', () => {
  const ship = () => read('.claude/commands/ship.md');

  it('runs only after Daniel says go', () => {
    expect(ship()).toMatch(GO_RULE);
    expect(ship()).toMatch(/otherwise.*stop/i);
  });

  it('starts the developer subagent, then reviews its report and PR', () => {
    const s = ship();
    expect(s).toMatch(/subagent_type[`"': ]+developer/);
    expect(s).toContain('docs/reports/TASK-NNN.md');
    expect(s).toMatch(/gh pr view/);
    expect(s).toMatch(/short review/i);
    expect(s).toMatch(/never merges?/i);
  });
});

describe('the developer subagent (TASK-041)', () => {
  const agent = () => read('.claude/agents/developer.md');

  it('is the developer, and runs the /next flow', () => {
    const fm = frontMatter(agent());
    expect(fm.name).toBe('developer');
    expect(fm.description).toMatch(/next ready TaDa task/i);
    expect(agent()).toContain('.claude/commands/next.md');
  });

  it('returns only the 5-line summary and the PR link', () => {
    expect(agent()).toMatch(/only the 5-line summary and the PR link/i);
  });

  it('keeps the same allowlist and deny list: no tool list or permission mode of its own', () => {
    const fm = frontMatter(agent());
    expect(fm).not.toHaveProperty('tools');
    expect(fm).not.toHaveProperty('disallowedTools');
    expect(fm).not.toHaveProperty('permissionMode');
    expect(agent()).toContain('.claude/settings.json');
  });

  it('never merges, deploys or pushes to main', () => {
    expect(agent()).toMatch(/never push(es)? to `?main`?, never merges?.*never deploys?/i);
  });
});

describe('README: how it is built (TASK-041)', () => {
  it('names the CTO session and the developer subagent, in text and image source', () => {
    expect(read('README.md')).toMatch(/CTO session \(Claude Code\)[^\n]*developer subagent/);
    const html = read('docs/readme/source/pipeline.html');
    expect(html).toContain('CTO session (Claude Code)');
    expect(html).toMatch(/Developer subagent/);
    expect(html).not.toContain('CTO chat');
  });
});

describe('the policy explains /cto and /ship (TASK-041)', () => {
  it('AGENT-POLICY.md covers the developer subagent and the go rule', () => {
    const policy = read('docs/security/AGENT-POLICY.md');
    expect(policy).toContain('.claude/agents/developer.md');
    expect(policy).toMatch(GO_RULE);
  });
});
