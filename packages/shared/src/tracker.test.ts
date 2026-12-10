import { describe, expect, it } from 'vitest';
import {
  TRACKER_COLUMNS,
  boardColumns,
  commitUrl,
  filterTasks,
  isTaskStatus,
  needsAnswer,
  type TrackerTask,
} from './tracker';

const task = (
  number: number,
  status: TrackerTask['status'],
  title = `Task ${number}`,
): TrackerTask => ({
  number,
  id: `TASK-${String(number).padStart(3, '0')}`,
  title,
  status,
  deploy: 'auto',
  spec: 'Screens',
  file: `docs/tasks/TASK-${number}.md`,
  report: null,
  createdAt: null,
  doneAt: null,
  commits: [],
  openQuestions: false,
  blocked: false,
  summary: '',
});

const TASKS = [
  task(3, 'done', 'Weather card'),
  task(1, 'done', 'Firebase wiring'),
  task(4, 'ready', 'Talk follow-ups'),
  task(2, 'blocked', 'Voice'),
  task(5, 'postponed'),
  task(6, 'in-progress', 'TaskTracker board'),
  task(7, 'in-review', 'Agent lockdown'),
];

describe('TaskTracker board', () => {
  it('six columns in order: Postponed, Ready, In progress, In review, Blocked, Done', () => {
    expect(TRACKER_COLUMNS.map((c) => c.label)).toEqual([
      'Postponed',
      'Ready',
      'In progress',
      'In review',
      'Blocked',
      'Done',
    ]);
    expect(isTaskStatus('postponed')).toBe(true);
    expect(isTaskStatus('in-review')).toBe(true);
    expect(isTaskStatus('maybe')).toBe(false);
  });

  it('groups tasks; Done newest first, the rest in task order', () => {
    const cols = boardColumns(TASKS);
    expect(cols.map((c) => c.tasks.map((t) => t.number))).toEqual([
      [5],
      [4],
      [6],
      [7],
      [2],
      [3, 1],
    ]);
  });

  it('filters by words in id, number or title, and can hide Done', () => {
    expect(filterTasks(TASKS, 'weather', false).map((t) => t.number)).toEqual([3]);
    expect(filterTasks(TASKS, 'TASK-006', false).map((t) => t.number)).toEqual([6]);
    expect(filterTasks(TASKS, 'task board', false).map((t) => t.number)).toEqual([6]);
    expect(filterTasks(TASKS, '', true).some((t) => t.status === 'done')).toBe(false);
    expect(filterTasks(TASKS, '', false)).toHaveLength(7);
  });
});

describe('the "?" marker (TASK-023)', () => {
  const q = (t: TrackerTask, doneAt: string | null, openQuestions = true): TrackerTask => ({
    ...t,
    doneAt,
    openQuestions,
  });
  const tasks = [
    q(task(20, 'done'), '2026-12-07T10:00:00Z'),
    q(task(21, 'done'), '2026-12-07T12:00:00Z'),
    q(task(22, 'blocked'), null, false),
    q(task(23, 'ready'), null),
  ];

  it('only the latest done task with questions, and blocked tasks', () => {
    expect(tasks.map((t) => needsAnswer(t, tasks))).toEqual([false, true, true, false]);
  });

  it('a task in review (an open PR) shows it while its report asks something (TASK-031)', () => {
    const review = q(task(24, 'in-review'), null);
    expect(needsAnswer(review, [...tasks, review])).toBe(true);
    expect(needsAnswer(q(review, null, false), tasks)).toBe(false);
  });

  it('the latest done task without questions: no marker anywhere among done', () => {
    const quiet = [tasks[0]!, q(task(21, 'done'), '2026-12-07T12:00:00Z', false)];
    expect(quiet.map((t) => needsAnswer(t, quiet))).toEqual([false, false]);
  });

  it('same done time: the higher number is the latest', () => {
    const same = [
      q(task(5, 'done'), '2026-12-07T12:00:00Z'),
      q(task(6, 'done'), '2026-12-07T12:00:00Z'),
    ];
    expect(same.map((t) => needsAnswer(t, same))).toEqual([false, true]);
  });
});

describe('commit links (TASK-033)', () => {
  it('TASK-001 to 027 live in the private archive; TASK-028 onward in the public repo', () => {
    expect(commitUrl(1, 'abc1234')).toBe(
      'https://github.com/danielduartego/tada-archive/commit/abc1234',
    );
    expect(commitUrl(27, 'abc1234')).toBe(
      'https://github.com/danielduartego/tada-archive/commit/abc1234',
    );
    expect(commitUrl(28, 'abc1234')).toBe('https://github.com/danielduartego/tada/commit/abc1234');
  });
});
