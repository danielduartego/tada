import { addDays, dayLabel, type Day } from '@tada/shared';

/** How many days "Watched lately" shows, today included. */
export const WATCHED_DAYS = 7;

export interface WatchedDay {
  day: string;
  /** "Today", "Yesterday" or "Sunday, Dec 13". */
  label: string;
  titles: string[];
}

/** The cartoons each day played, latest day first (TASK-045); days without any are left out. */
export function watchedLately(
  days: readonly (Partial<Pick<Day, 'played'>> & { id: string })[],
  videos: readonly { id: string; title: string }[],
  today: string,
): WatchedDay[] {
  const title = new Map(videos.map((v) => [v.id, v.title]));
  return days
    .filter((d) => d.played?.length)
    .sort((a, b) => b.id.localeCompare(a.id))
    .map((d) => ({
      day: d.id,
      label: d.id === addDays(today, -1) ? 'Yesterday' : dayLabel(d.id, today),
      titles: d.played!.map((id) => title.get(id) ?? 'Removed video'),
    }));
}
