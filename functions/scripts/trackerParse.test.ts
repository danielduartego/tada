import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { TASK_STATUSES } from '@tada/shared';
import { parseReport, parseTask, plain } from './trackerParse';

const DOCS = fileURLToPath(new URL('../../docs', import.meta.url));
const taskFiles = readdirSync(`${DOCS}/tasks`).filter((f) => /^TASK-\d+.*\.md$/.test(f));

describe('every task in docs/tasks', () => {
  it('parses: number, title, a known status, deploy and spec', () => {
    expect(taskFiles.length).toBeGreaterThanOrEqual(22);
    const numbers = new Set<number>();
    for (const f of taskFiles) {
      const t = parseTask(f, readFileSync(`${DOCS}/tasks/${f}`, 'utf8'));
      expect(t.id).toBe(f.slice(0, 8));
      expect(t.title.length, f).toBeGreaterThan(3);
      expect(t.title).not.toMatch(/^TASK-/);
      expect(TASK_STATUSES).toContain(t.status);
      expect(t.deploy, f).not.toBe('');
      expect(t.spec, f).not.toBe('');
      numbers.add(t.number);
    }
    expect(numbers.size).toBe(taskFiles.length);
  });

  it('every report parses with a summary', () => {
    for (const f of taskFiles) {
      const path = `${DOCS}/reports/${f.slice(0, 8)}.md`;
      if (!existsSync(path)) continue;
      const r = parseReport(readFileSync(path, 'utf8'));
      expect(r.summary.length, path).toBeGreaterThan(10);
      expect(r.summary.length).toBeLessThanOrEqual(400);
    }
  });
});

describe('task header', () => {
  const md = (status: string) =>
    `# TASK-030: Something new\n\nStatus: ${status}\nDeploy: tv\nSpec: Screens\n\nBody`;

  it('reads every status, including postponed and blocked', () => {
    for (const s of TASK_STATUSES) expect(parseTask('TASK-030-x.md', md(s)).status).toBe(s);
    expect(parseTask('TASK-030-x.md', md('blocked (secret)')).status).toBe('blocked');
    expect(parseTask('TASK-030-x.md', md('Done')).status).toBe('done');
  });

  it('title without the id; header lines as written', () => {
    expect(parseTask('TASK-030-x.md', md('ready'))).toEqual({
      number: 30,
      id: 'TASK-030',
      title: 'Something new',
      status: 'ready',
      deploy: 'tv',
      spec: 'Screens',
    });
  });

  it('refuses an unknown status or file name', () => {
    expect(() => parseTask('TASK-030-x.md', md('maybe'))).toThrow(/unknown status/);
    expect(() => parseTask('notes.md', md('ready'))).toThrow();
  });
});

describe('report', () => {
  it('summary: the Status line, else the first section', () => {
    expect(parseReport('# T\n\nStatus: done. Built and **shipped**.\n\n## What\n\nx').summary).toBe(
      'Built and shipped.',
    );
    expect(
      parseReport(
        '# T\n\nStatus: done\n\n## What changed\n\n- **Seed** `a.ts`: four tasks.\n- Kids.\n',
      ).summary,
    ).toBe('Seed a.ts: four tasks. Kids.');
    expect(parseReport(`# T\n\nStatus: done. ${'word '.repeat(200)}`).summary).toHaveLength(400);
  });

  it('open questions and Blocked only when they say something', () => {
    const r = (q: string, b: string) =>
      parseReport(
        `# T\n\nStatus: done\n\n## Questions for the CTO\n\n${q}\n\n## Blocked\n\n${b}\n`,
      );
    expect(r('None.', 'Nothing.')).toMatchObject({ openQuestions: false, blocked: false });
    expect(r('1. Should it?', 'The secret is missing.')).toMatchObject({
      openQuestions: true,
      blocked: true,
    });
    expect(parseReport('# T\n\n## Blocked: the secret\n\nDenied.').blocked).toBe(true);
  });

  it('commit candidates: hex words with letters and digits, no colours or numbers', () => {
    const r = parseReport(
      'Pushed `772756d` and 985e564 (and 772756d again). Colour #1a1a1a, 1638 chars, deadbeef, a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0.',
    );
    expect(r.commitCandidates).toEqual([
      '772756d',
      '985e564',
      'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0',
    ]);
  });

  it('plain text', () => {
    expect(plain('**Bold** `code` [link](http://x) _i_')).toBe('Bold code link i');
  });
});
