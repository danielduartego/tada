/**
 * One-line summaries for the Settings rows (AdminSettings.dc.html) and the Routine's voice
 * status. Pure, unit-tested in summaries.test.ts.
 */
import {
  VOICE_ICONS,
  formatTimeOfDay,
  type FamilySettings,
  type Task,
  type TaskIcon,
  type Weekday,
} from '@tada/shared';
import { DAY_NAMES, WEEKDAYS } from './schedule';

/** "Theo, Ava and Mia" */
const andList = (w: readonly string[]): string =>
  w.length <= 1 ? (w[0] ?? '') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`;

/** "Theo and Ava" */
export const kidsSummary = (names: readonly string[]): string =>
  names.length === 0 ? 'No kids yet' : andList(names);

const SCHOOL_DAYS: readonly Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri'];

/** "Leave at 8:15 on weekdays", "Leave at 8:15 on Mon and Wed", "Leave times on 3 days". */
export function scheduleSummary(settings: Pick<FamilySettings, 'leaveTimes'>): string {
  const on = WEEKDAYS.filter((d) => !!settings.leaveTimes[d]);
  if (on.length === 0) return 'No leave times';
  const times = new Set(on.map((d) => settings.leaveTimes[d]));
  if (times.size > 1) return `Leave times on ${on.length} days`;
  const at = formatTimeOfDay([...times][0]!);
  if (on.length === 7) return `Leave at ${at} every day`;
  const days =
    on.length === 5 && SCHOOL_DAYS.every((d) => on.includes(d))
        ? 'weekdays'
        : andList(on.map((d) => DAY_NAMES[d].slice(0, 3)));
  return `Leave at ${at} on ${days}`;
}

/** "20 min a day, 3 videos" */
export function cartoonsSummary(minutes: number, videos: number): string {
  const v = videos === 0 ? 'no videos yet' : videos === 1 ? '1 video' : `${videos} videos`;
  return `${minutes} min a day, ${v}`;
}

/** "1 paired" */
export const tvsSummary = (n: number | undefined): string =>
  n === undefined ? '…' : n === 0 ? 'None paired yet' : `${n} paired`;

/** The Routine row's voice line: the parent's clip, the built-in prompt, or nothing. */
export function voiceStatus(task: Pick<Task, 'icon' | 'audioUrl' | 'audioSeconds'>): string {
  if (task.audioUrl) {
    const s = task.audioSeconds;
    return typeof s === 'number' && s > 0 ? `Your voice, ${Math.max(1, Math.round(s))} s` : 'Your voice';
  }
  return (VOICE_ICONS as readonly TaskIcon[]).includes(task.icon) ? 'Built-in voice' : 'No voice yet';
}

/** "0:03" */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
