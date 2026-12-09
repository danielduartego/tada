/** TaskTracker's own little bot (TASK-022): a rounded head, two pill eyes, an antenna. */
export function BotIcon({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <path d="M16 5.5v4" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="16" cy="5" r="2.2" fill="var(--accent)" />
      <rect x="5" y="10" width="22" height="17" rx="6.5" fill="var(--accent)" />
      <rect x="10.5" y="14.5" width="3.6" height="7" rx="1.8" fill="var(--canvas)" />
      <rect x="17.9" y="14.5" width="3.6" height="7" rx="1.8" fill="var(--canvas)" />
    </svg>
  );
}
