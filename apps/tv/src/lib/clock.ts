/**
 * The TV's clock. In `vite dev` only, `?now=2026-11-11T07:57:00-08:00` shifts it so the
 * morning screens can be checked (and screenshotted) at any time of day. Production
 * builds strip the override.
 */
function devOffset(): number {
  if (!import.meta.env.DEV || typeof location === 'undefined') return 0;
  const at = Date.parse(new URLSearchParams(location.search).get('now') ?? '');
  return Number.isFinite(at) ? at - Date.now() : 0;
}

const offset = devOffset();

export const appNow = (): number => Date.now() + offset;
