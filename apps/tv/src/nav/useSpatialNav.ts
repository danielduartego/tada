import { useEffect } from 'react';
import { KEY_TO_DIRECTION, nearest, type Direction } from './spatial';

export const FOCUSABLE = '[data-focus]:not([disabled])';
export const DEFAULT_FOCUS = '[data-focus-default]';
/** A modal (e.g. the Parent mode menu): while one is open, the D-pad stays inside it. */
export const FOCUS_SCOPE = '[data-focus-scope]';

const isVisible = (el: Element) => el.getClientRects().length > 0;

/** The innermost open focus scope, or the whole document. */
export function scope(): ParentNode {
  const scopes = document.querySelectorAll(FOCUS_SCOPE);
  return innermost(scopes) ?? document;
}

/** The innermost of the open scopes (pure; `scope()` reads them from the page). */
export const innermost = <T>(scopes: ArrayLike<T>): T | null => scopes[scopes.length - 1] ?? null;

/**
 * A full screen's own key listener (Team Quest's Up/Down, the player's Left/Right; window
 * capture, ahead of the D-pad) acts only while its scope is the innermost one. With Parent
 * mode or a dialog open above it, the keys belong to that instead (TASK-018: Parent mode
 * over a game couldn't move).
 */
export const ownsKeys = <T>(own: T | null, scopes: ArrayLike<T>): boolean =>
  own !== null && innermost(scopes) === own;

/** Whether `el` (a screen's data-focus-scope root) owns the D-pad right now. */
export const screenOwnsKeys = (el: Element | null): boolean =>
  ownsKeys(el, document.querySelectorAll(FOCUS_SCOPE));

/**
 * Where focus goes back to when a modal closes: the element that had it before it opened,
 * if it's still on the page and reachable; otherwise the screen's default.
 */
export function restoreFocus(previous: Element | null): void {
  setTimeout(() => {
    if (
      previous instanceof HTMLElement &&
      previous.isConnected &&
      previous.matches(FOCUSABLE) &&
      scope().contains(previous)
    )
      focusElement(previous);
    else ensureFocus();
  }, 0);
}

export function focusables(root: ParentNode = scope()): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(isVisible);
}

/**
 * The focus ring follows `.is-focused` as well as `:focus`, because `:focus` doesn't
 * match while the page itself lacks focus (a WebView before its first key, a headless
 * browser), and the ring must always show on the TV.
 */
export const FOCUSED_CLASS = 'is-focused';

export function syncFocusClass(): void {
  const a = document.activeElement;
  for (const el of document.querySelectorAll(`.${FOCUSED_CLASS}`)) {
    if (el !== a) el.classList.remove(FOCUSED_CLASS);
  }
  if (a instanceof HTMLElement && a.matches('[data-focus]')) a.classList.add(FOCUSED_CLASS);
}

/** Focus `el`, scroll it into view inside its scrolling column, and show the ring. */
export function focusElement(el: HTMLElement | null | undefined): void {
  if (!el) return;
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  syncFocusClass();
}

/** Focus the screen's (or open modal's) default element, or its first focusable one. */
export function focusDefault(): void {
  const root = scope();
  focusElement(
    [...root.querySelectorAll<HTMLElement>(DEFAULT_FOCUS)].find(isVisible) ?? focusables(root)[0],
  );
}

/** Focus the default if nothing reachable has focus (after a screen or its data changes). */
export function ensureFocus(): void {
  const a = document.activeElement;
  if (!(a instanceof HTMLElement) || !a.matches(FOCUSABLE) || !scope().contains(a)) focusDefault();
}

export function move(dir: Direction): boolean {
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || cur === document.body || !cur.matches(FOCUSABLE) || !scope().contains(cur)) {
    focusDefault();
    return true;
  }
  const others = focusables().filter((el) => el !== cur && !el.contains(cur) && !cur.contains(el));
  const i = nearest(
    cur.getBoundingClientRect(),
    others.map((el) => el.getBoundingClientRect()),
    dir,
  );
  const next = others[i];
  if (!next) return false;
  focusElement(next);
  return true;
}

interface Options {
  /** Remote Back / Escape. Return true if handled; otherwise the app may exit. */
  onBack?: () => boolean;
}

/**
 * Installs D-pad handling for the whole app (desktop arrow keys and the Fire TV remote,
 * which the WebView delivers as the same key events). OK/Enter is left to the native
 * button click.
 */
export function useSpatialNav({ onBack }: Options = {}): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = KEY_TO_DIRECTION[e.key];
      if (dir) {
        const a = document.activeElement;
        // Inside a text field, Left/Right move the caret; Up/Down leave the field.
        if (a instanceof HTMLInputElement && (dir === 'left' || dir === 'right')) return;
        e.preventDefault();
        e.stopPropagation();
        move(dir);
        return;
      }
      if (e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack') {
        e.preventDefault();
        onBack?.();
      }
    };

    // Never leave the remote without a focused element (spec risk: "lost focus").
    const onFocusOut = () => {
      setTimeout(() => {
        ensureFocus();
        syncFocusClass();
      }, 0);
    };
    const onFocusIn = () => syncFocusClass();

    document.addEventListener('keydown', onKey, true);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('focusin', onFocusIn);
    focusDefault();
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, [onBack]);
}
