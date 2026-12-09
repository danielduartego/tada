/** The admin's building blocks (Admin*.dc.html): headers, cards, fields, switch, pickers. */
import { useState, type ReactNode } from 'react';
import type { BuddyShape } from '@tada/shared';
import { BUDDY_OPTIONS } from '../lib/kids';
import { routeHash, type Route } from '../lib/routes';
import { Buddy } from './brand';
import { Icon } from './Icon';

/** A tab's own page: big title and a line under it. */
export function Head({ title, lead }: { title: string; lead?: ReactNode }) {
  return (
    <header className="head">
      <h1>{title}</h1>
      {lead && <p>{lead}</p>}
    </header>
  );
}

/** A page under a tab: back arrow and title. */
export function SubHead({ title, back }: { title: string; back: Route }) {
  return (
    <header className="sub-head">
      <a className="back" href={routeHash(back)} aria-label="Back">
        <Icon name="back" size={26} stroke={2.4} />
      </a>
      <h1>{title}</h1>
    </header>
  );
}

export function Switch({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className="switch"
      onClick={() => onChange(!on)}
    >
      <span className="knob" />
    </button>
  );
}

/** − value + */
export function Stepper({
  value,
  label,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}: {
  value: number;
  label: string;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <span className="stepper" role="group" aria-label={label}>
      <button
        type="button"
        className="round"
        aria-label="Less"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
      >
        <Icon name="minus" size={22} stroke={2.4} />
      </button>
      <span className="stepper-value" aria-live="polite">
        {value}
        {unit}
      </span>
      <button
        type="button"
        className="round"
        aria-label="More"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
      >
        <Icon name="plus" size={22} stroke={2.4} />
      </button>
    </span>
  );
}

/**
 * A text field that saves on its own when it loses focus or on Enter, if the value
 * changed and passes `valid`. Keeps the typed text while editing even if data reloads.
 */
export function SavedText({
  value,
  onSave,
  label,
  maxLength,
  placeholder,
  valid = (v) => v.trim().length > 0,
}: {
  value: string;
  onSave: (v: string) => void;
  label: string;
  maxLength?: number;
  placeholder?: string;
  valid?: (v: string) => boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const v = draft.trim();
    setDraft(null);
    if (v !== value && valid(v)) onSave(v);
  };
  return (
    <label className="field">
      <span className="label">{label}</span>
      <input
        className="input"
        value={draft ?? value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
      />
    </label>
  );
}

export function IconPicker({
  icons,
  value,
  onPick,
}: {
  icons: readonly string[];
  value: string;
  onPick: (i: string) => void;
}) {
  return (
    <div className="field">
      <span className="label" id="icon-label">
        Icon
      </span>
      <div className="icon-grid" role="radiogroup" aria-labelledby="icon-label">
        {icons.map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={i === value}
            aria-label={i}
            className="icon-choice"
            onClick={() => onPick(i)}
          >
            <Icon name={i} size={30} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function BuddyPicker({
  value,
  onPick,
}: {
  value: number;
  onPick: (b: { shape: BuddyShape; color: string }) => void;
}) {
  return (
    <div className="field">
      <span className="label" id="buddy-label">
        Buddy
      </span>
      <div className="buddy-grid" role="radiogroup" aria-labelledby="buddy-label">
        {BUDDY_OPTIONS.map((b, i) => (
          <button
            key={b.shape}
            type="button"
            role="radio"
            aria-checked={i === value}
            aria-label={`Buddy ${i + 1}`}
            className="buddy-choice"
            style={{ background: b.tint }}
            onClick={() => onPick({ shape: b.shape, color: b.color })}
          >
            <Buddy shape={b.shape} color={b.color} face="smile" size={44} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Six dots: the drag handle. */
export function Grip() {
  return (
    <svg width="12" height="20" viewBox="0 0 12 20" aria-hidden fill="currentColor">
      {[3, 10, 17].flatMap((y) => [
        <circle key={`a${y}`} cx="3" cy={y} r="2" />,
        <circle key={`b${y}`} cx="9" cy={y} r="2" />,
      ])}
    </svg>
  );
}

export function Loading() {
  return <p className="loading">Loading…</p>;
}
