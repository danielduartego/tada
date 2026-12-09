import { ICONS, iconKey, type IconPart } from '@tada/shared';

interface Props {
  name: string | undefined | null;
  size?: number;
  /** Stroke width in viewBox units. */
  stroke?: number;
  className?: string;
}

const part = (p: IconPart, i: number) =>
  'd' in p ? (
    <path key={i} d={p.d} />
  ) : 'circle' in p ? (
    <circle key={i} cx={p.circle[0]} cy={p.circle[1]} r={p.circle[2]} />
  ) : 'ellipse' in p ? (
    <ellipse key={i} cx={p.ellipse[0]} cy={p.ellipse[1]} rx={p.ellipse[2]} ry={p.ellipse[3]} />
  ) : (
    <rect key={i} x={p.rect[0]} y={p.rect[1]} width={p.rect[2]} height={p.rect[3]} rx={p.rect[4]} />
  );

/**
 * One icon from the TaDa set (@tada/shared ICONS), coloured with `currentColor`.
 * Decorative (aria-hidden). apps/tv/src/ui/Icon.tsx is the same component (parity-tested).
 */
export function Icon({ name, size = 24, stroke = 2, className }: Props) {
  const key = iconKey(name);
  const def = ICONS[key]!;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={def.fill ? 'currentColor' : 'none'}
      stroke={def.fill ? 'none' : 'currentColor'}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      data-icon={key}
    >
      {def.parts.map(part)}
    </svg>
  );
}
