/**
 * TaskTracker (TASK-022), pure: a task file and its report → the facts on the board.
 * Git dates and commit checks are added by trackerSync.ts.
 */
import { isTaskStatus, type TaskStatus } from '@tada/shared';

export interface ParsedTask {
  number: number;
  id: string;
  title: string;
  status: TaskStatus;
  deploy: string;
  spec: string;
}

export interface ParsedReport {
  summary: string;
  openQuestions: boolean;
  blocked: boolean;
  /** Hex words that may be commit hashes (sync keeps the ones git knows). */
  commitCandidates: string[];
}

const header = (md: string, name: string): string =>
  new RegExp(`^${name}:\\s*(.*)$`, 'm').exec(md)?.[1]?.trim() ?? '';

/** docs/tasks/TASK-022-task-tracker.md → its number, title and header lines. */
export function parseTask(fileName: string, md: string): ParsedTask {
  const m = /TASK-(\d{3,})/.exec(fileName);
  if (!m) throw new Error(`Not a task file: ${fileName}`);
  const number = Number(m[1]);
  const id = `TASK-${m[1]}`;
  const heading = /^#\s+(.+)$/m.exec(md)?.[1]?.trim() ?? id;
  const title = heading.replace(new RegExp(`^${id}\\s*[:—-]\\s*`), '').trim();
  const raw =
    header(md, 'Status')
      .toLowerCase()
      .split(/[\s.,(]/)[0] ?? '';
  if (!isTaskStatus(raw)) throw new Error(`${id}: unknown status "${header(md, 'Status')}"`);
  return { number, id, title, status: raw, deploy: header(md, 'Deploy'), spec: header(md, 'Spec') };
}

/** Markdown → plain words: no emphasis, code ticks, links or list marks. */
export function plain(md: string): string {
  return md
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]+/g, '')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, '')
    .replace(/^#+\s*/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** `## Heading` sections: heading → body (until the next `##`). */
function sections(md: string): { heading: string; body: string }[] {
  const out: { heading: string; body: string }[] = [];
  const parts = md.split(/^##\s+/m).slice(1);
  for (const p of parts) {
    const nl = p.indexOf('\n');
    out.push({
      heading: p.slice(0, nl < 0 ? undefined : nl).trim(),
      body: nl < 0 ? '' : p.slice(nl + 1),
    });
  }
  return out;
}

/** A section that says something: not empty, not just "None." or "Nothing.". */
const saysSomething = (body: string): boolean => {
  const t = plain(body);
  return t.length > 0 && !/^(none|nothing|no questions|n\/a)\b/i.test(t);
};

const SUMMARY_MAX = 400;

/** The report's facts: its first lines, open questions, a Blocked section, commit hashes. */
export function parseReport(md: string): ParsedReport {
  const all = sections(md);
  // "Status: done. Built and shipped…" says it best; else the first section's opening.
  const status = header(md, 'Status').replace(/^[a-z-]+\.?\s*/i, '');
  let summary = plain(status);
  if (!summary) {
    const first = all[0]?.body ?? '';
    const lines = first
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !/^\|/.test(l))
      .slice(0, 3);
    summary = plain(lines.join('\n'));
  }
  if (summary.length > SUMMARY_MAX) summary = `${summary.slice(0, SUMMARY_MAX - 1).trimEnd()}…`;
  const commitCandidates = [
    ...new Set(
      [...md.matchAll(/(?<![\w#-])([0-9a-f]{7,40})(?![\w-])/g)]
        .map((m) => m[1]!)
        .filter((h) => /[a-f]/.test(h) && /\d/.test(h)),
    ),
  ];
  return {
    summary,
    openQuestions: all.some((s) => /question/i.test(s.heading) && saysSomething(s.body)),
    blocked: all.some((s) => /^blocked\b/i.test(s.heading) && saysSomething(s.body)),
    commitCandidates,
  };
}
