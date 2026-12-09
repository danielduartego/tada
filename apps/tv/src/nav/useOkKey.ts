import { useEffect, useRef } from 'react';
import { OkPress } from './okPress';
import { FOCUSABLE } from './useSpatialNav';

const isOk = (e: KeyboardEvent) => e.key === 'Enter' || e.key === ' ';

/**
 * OK on the remote: every D-pad target activates on **release** (the native button click
 * on keydown is suppressed), and holding OK for `ms` calls `onHold` (Parent mode) instead.
 * The release that ends a hold activates nothing, so a parent opening Parent mode on a
 * tile never marks it done. Repeats while held are swallowed.
 */
export function useOkKey(onHold: () => void, holdEnabled: boolean, ms = 2000): void {
  const cb = useRef(onHold);
  const on = useRef(holdEnabled);
  useEffect(() => {
    cb.current = onHold;
    on.current = holdEnabled;
  }, [onHold, holdEnabled]);

  useEffect(() => {
    const ok = new OkPress<HTMLElement>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const swallow = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const focused = () => {
      const a = document.activeElement;
      return a instanceof HTMLElement && a.matches(FOCUSABLE) ? a : null;
    };

    const down = (e: KeyboardEvent) => {
      if (!isOk(e)) return;
      const target = focused();
      if (ok.holding || ok.pressed || e.repeat) return swallow(e);
      if (target) e.preventDefault(); // no native click on keydown
      if (ok.down(target, e.repeat) || (!target && on.current && ok.down(document.body, false))) {
        if (!on.current) return;
        timer = setTimeout(() => {
          timer = undefined;
          if (ok.hold()) cb.current();
        }, ms);
      }
    };

    const up = (e: KeyboardEvent) => {
      if (!isOk(e)) return;
      clearTimeout(timer);
      timer = undefined;
      const wasHold = ok.holding;
      const target = ok.up();
      if (wasHold || target) swallow(e); // Space would click natively on keyup
      if (target && target !== document.body && target.isConnected && target.matches(FOCUSABLE)) {
        target.click();
      }
    };

    document.addEventListener('keydown', down, true);
    document.addEventListener('keyup', up, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', down, true);
      document.removeEventListener('keyup', up, true);
    };
  }, [ms]);
}
