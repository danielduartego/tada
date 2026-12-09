/**
 * The tada mark, wordmark and buddies (docs/design/rebrand/Brand.dc.html), drawn from the
 * shared brand data in @tada/shared. Decorative: aria-hidden unless a label is given.
 */
import {
  BUDDY_BODIES,
  FACES,
  MARK,
  buddyFor,
  type BodyPart,
  type BuddyShape,
  type Face,
  type MarkVariant,
} from '@tada/shared';

export function Mark({ variant = 'paper', size = 84 }: { variant?: MarkVariant; size?: number }) {
  const c = MARK.colors[variant];
  const [x, y, w, h, r] = MARK.horizon;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="mark">
      <path d={MARK.sun} fill={c.sun} />
      {MARK.eyes.map(([cx, cy, rr]) => (
        <circle key={cx} cx={cx} cy={cy} r={rr} fill={c.eyes} />
      ))}
      <path d={MARK.rays} stroke={c.rays} strokeWidth={4.5} strokeLinecap="round" fill="none" />
      <rect x={x} y={y} width={w} height={h} rx={r} fill={c.horizon} />
    </svg>
  );
}

/** The mark and the lowercase "tada". */
export function Wordmark({
  size = 68,
  variant = 'paper',
}: {
  size?: number;
  variant?: MarkVariant;
}) {
  return (
    <span className="wordmark" style={{ fontSize: size }} aria-label="tada">
      <Mark variant={variant} size={size * 1.24} />
      <span aria-hidden>tada</span>
    </span>
  );
}

const body = (p: BodyPart, i: number, color: string) =>
  'd' in p ? (
    <path
      key={i}
      d={p.d}
      fill={color}
      stroke={p.stroke ? color : undefined}
      strokeWidth={p.stroke}
      strokeLinejoin="round"
    />
  ) : 'circle' in p ? (
    <circle key={i} cx={p.circle[0]} cy={p.circle[1]} r={p.circle[2]} fill={color} />
  ) : (
    <rect
      key={i}
      x={p.rect[0]}
      y={p.rect[1]}
      width={p.rect[2]}
      height={p.rect[3]}
      rx={p.rect[4]}
      fill={color}
    />
  );

/** A face's marks in Ink (FACES in @tada/shared). */
export function FaceMarks({ face, dy = 0 }: { face: Face; dy?: number }) {
  const f = FACES[face];
  return (
    <g
      transform={`translate(0 ${dy})`}
      fill="none"
      stroke="#1B2140"
      strokeWidth={4.6}
      strokeLinecap="round"
      data-face={face}
    >
      {f.dots.map(([cx, cy, r]) => (
        <circle key={cx} cx={cx} cy={cy} r={r} fill="#1B2140" stroke="none" />
      ))}
      {f.lines.map((d) => (
        <path key={d} d={d} />
      ))}
      {f.mouth && <path d={f.mouth} fill="#1B2140" strokeLinejoin="round" />}
      {f.cheeks && (
        <>
          <circle cx={24} cy={67} r={5} fill="#FFFFFF" fillOpacity={0.4} stroke="none" />
          <circle cx={76} cy={67} r={5} fill="#FFFFFF" fillOpacity={0.4} stroke="none" />
        </>
      )}
    </g>
  );
}

/** A kid's buddy: their shape in their colour, with a face (the progress bar). */
export function Buddy({
  shape,
  color,
  face = 'smile',
  size = 150,
  tilt = 0,
  index = 0,
}: {
  shape: BuddyShape | string | undefined;
  color: string;
  face?: Face;
  size?: number;
  tilt?: number;
  /** The kid's place in order, for the fallback shape. */
  index?: number;
}) {
  const s = buddyFor(shape, index);
  const b = BUDDY_BODIES[s];
  return (
    <svg
      className="buddy"
      width={size}
      height={size * 1.04}
      viewBox="0 0 100 104"
      aria-hidden
      data-buddy={s}
      style={tilt ? { transform: `rotate(${tilt}deg)` } : undefined}
    >
      {b.parts.map((p, i) => body(p, i, color))}
      <FaceMarks face={face} dy={b.faceY} />
    </svg>
  );
}

/** The round sun with a face (the countdown marker, "Everyone", the door). */
export function SunFace({ face = 'smile', size = 84 }: { face?: Face; size?: number }) {
  return (
    <svg className="sunface" width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <circle cx={50} cy={50} r={48} fill="#FFB627" />
      <FaceMarks face={face} />
    </svg>
  );
}
