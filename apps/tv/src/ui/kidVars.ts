import type { CSSProperties } from 'react';
import type { KidShade } from '@tada/shared';

/** CSS variables for a kid's shades (`--kid`, `--kid-tint`, `--kid-text`, …). */
export const kidVars = (s: KidShade) =>
  ({
    '--kid': s.base,
    '--kid-tint': s.tint,
    '--kid-text': s.text,
    '--kid-on': s.onBase,
    '--kid-edge': s.edge,
  }) as CSSProperties;
