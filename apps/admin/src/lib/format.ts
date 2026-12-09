/** "just now", "5 min ago", "3 h ago", "2 days ago", or "never". */
export function ago(ms: number | undefined, now: number): string {
  if (ms === undefined) return 'never';
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? '1 day ago' : `${d} days ago`;
}

/** The browser's timezone, and the full list for the picker. */
export function timezones(): { current: string; all: string[] } {
  const current = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  let all: string[];
  try {
    all = Intl.supportedValuesOf('timeZone');
  } catch {
    all = [];
  }
  if (!all.includes(current)) all = [current, ...all];
  return { current, all };
}

/**
 * The message to show for a failed call: the function's own text, or a generic one. The
 * Functions SDK appends the HTTP status (" [400]"), which parents don't need.
 */
export function errorText(e: unknown): string {
  const err = e as { code?: string; message?: string };
  if (err?.code === 'functions/internal' || err?.code === 'functions/unavailable' || !err?.message) {
    return 'Something went wrong. Check your connection and try again.';
  }
  return err.message.replace(/\s*\[\d{3}\]$/, '');
}
