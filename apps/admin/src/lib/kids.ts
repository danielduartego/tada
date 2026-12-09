import {
  BUDDY_SHAPES,
  KID_COLORS,
  KID_SHADES,
  dayDoc,
  gameProgressDoc,
  kidDoc,
  type BuddyShape,
} from '@tada/shared';

/** The first kid colour nobody uses yet (wraps around after 4 kids). */
export function nextKidColor(used: readonly string[]): string {
  const taken = new Set(used.map((c) => c.toUpperCase()));
  return KID_COLORS.find((c) => !taken.has(c)) ?? KID_COLORS[used.length % KID_COLORS.length]!;
}

/** The first buddy shape nobody uses yet (wraps around after 4 kids). */
export function nextBuddy(used: readonly (string | undefined)[]): BuddyShape {
  const taken = new Set(used);
  return BUDDY_SHAPES.find((b) => !taken.has(b)) ?? BUDDY_SHAPES[used.length % BUDDY_SHAPES.length]!;
}

/** Unlock rule wording from the kids' names (AdminCartoons.dc.html). */
export function unlockLabels(names: readonly string[]): { both: string; perKid: string } {
  const perKid = 'Each kid when they finish';
  if (names.length === 1) return { both: `When ${names[0]} is done`, perKid };
  if (names.length === 2) return { both: `When ${names[0]} and ${names[1]} are both done`, perKid };
  return { both: names.length ? 'When everyone is done' : 'When every kid is done', perKid };
}

/** Writes per batch when clearing a kid's progress (Firestore allows 500). */
export const BATCH_LIMIT = 400;

/** Splits `items` into groups of at most `size`. */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Ids of the day docs that hold progress for `kidId`. */
export function daysWithKid(
  days: readonly { id: string; data: { kids?: Record<string, unknown> } }[],
  kidId: string,
): string[] {
  return days.filter((d) => d.data.kids && kidId in d.data.kids).map((d) => d.id);
}

/** One write when deleting a kid: clear them from a day, or delete a doc. */
export type DeleteOp = { op: 'clearDay'; path: string } | { op: 'delete'; path: string };

/**
 * Deleting a kid, in batches: clear them from every day that has them, then (last
 * batch) delete their Team Quest progress and the kid. A failure part-way leaves the
 * kid listed, so Delete can be tried again.
 */
export function kidDeletePlan(
  familyId: string,
  kidId: string,
  dayIds: readonly string[],
): DeleteOp[][] {
  const groups: DeleteOp[][] = chunk(dayIds, BATCH_LIMIT).map((ids) =>
    ids.map((id) => ({ op: 'clearDay' as const, path: dayDoc(familyId, id) })),
  );
  if (groups.length === 0) groups.push([]);
  groups[groups.length - 1]!.push(
    { op: 'delete', path: gameProgressDoc(familyId, kidId) },
    { op: 'delete', path: kidDoc(familyId, kidId) },
  );
  return groups;
}

/** Buddy i is the i-th shape in the i-th kid colour (AdminKidAdd.dc.html). */
export const BUDDY_OPTIONS = BUDDY_SHAPES.map((shape, i) => ({
  shape,
  color: KID_COLORS[i]!,
  tint: KID_SHADES[i]!.tint,
}));

/** The buddy option a kid has now (by shape), or -1. */
export const buddyIndex = (shape: string | undefined) =>
  BUDDY_OPTIONS.findIndex((b) => b.shape === shape);
