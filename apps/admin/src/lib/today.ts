/**
 * The Today page's pure parts (unit-tested in today.test.ts): the last check to undo, the
 * cartoon override for Unlock/Lock, "3 tasks to go", and the weather sentence.
 */
import {
  ITEMS,
  clothingFor,
  degrees,
  sky,
  wearRows,
  type CartoonOverride,
  type Day,
  type Forecast,
  type KidProgress,
  type UnlockRule,
} from '@tada/shared';

const millis = (t: unknown): number => {
  if (t && typeof (t as { toMillis?: unknown }).toMillis === 'function')
    return (t as { toMillis: () => number }).toMillis();
  // A serverTimestamp() still on its way reads as null: it's the newest check.
  return Number.POSITIVE_INFINITY;
};

/** The most recent check among today's kids and tasks, or null when nothing is checked. */
export function lastDone(
  day: Pick<Day, 'kids'> | null | undefined,
  kidIds: readonly string[],
  taskIds: readonly string[],
): { kidId: string; taskId: string } | null {
  let best: { kidId: string; taskId: string; at: number } | null = null;
  for (const kidId of kidIds) {
    const completed = day?.kids?.[kidId]?.completed ?? {};
    for (const taskId of taskIds) {
      if (!(taskId in completed)) continue;
      const at = millis(completed[taskId]);
      if (!best || at >= best.at) best = { kidId, taskId, at };
    }
  }
  return best && { kidId: best.kidId, taskId: best.taskId };
}

/**
 * The override for a parent's Unlock (want = true) or Lock: none when the unlock rule
 * already says so, so the rule takes over again.
 */
export function overrideFor(want: boolean, byRule: boolean): CartoonOverride | null {
  if (want === byRule) return null;
  return want ? 'unlocked' : 'locked';
}

/** Tasks left before cartoons unlock by the rule: everyone's for "both", the closest kid's for "perKid". */
export function tasksToGo(rule: UnlockRule, kids: readonly KidProgress[]): number {
  const left = kids.map((k) => Math.max(0, k.total - k.done));
  if (left.length === 0) return 0;
  return rule === 'perKid' ? Math.min(...left) : left.reduce((a, b) => a + b, 0);
}

/** "Raincoat, boots and hat" */
export function listWords(words: readonly string[]): string {
  const w = words.map((x, i) => (i === 0 ? x : x.toLowerCase()));
  return w.length <= 1 ? (w[0] ?? '') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`;
}

/**
 * "16° and drizzly. Raincoat and boots for both." from the weather now (TASK-039) and each kid's
 * clothing (the same rules as the TV's footer).
 */
export function weatherSentence(
  f: Forecast,
  kids: readonly { name: string; age: number }[],
): string {
  const head = `${degrees(f.temp)} and ${sky(f.nowCode, f.isDay).toLowerCase()}.`;
  if (kids.length === 0) return head;
  const rows = wearRows(kids.map((k) => ({ kid: k, keys: clothingFor(f, k.age) })));
  const parts = rows
    .filter((r) => r.keys.length > 0)
    .map((r) => {
      const what = listWords(r.keys.map((k) => ITEMS[k].label));
      const who = r.label ? r.label.toLowerCase() : r.kids[0]!.name;
      return `${what} for ${who}.`;
    });
  return [head, ...parts].join(' ');
}
