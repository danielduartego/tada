import { useEffect } from 'react';
import { BEFORE_THE_DOOR, TIME_TO_GO_MS, type Leave } from '@tada/shared';
import { Focusable } from '../nav/Focusable';
import { focusDefault } from '../nav/useSpatialNav';
import { Buddy, SunFace } from '../ui/brand';
import { Icon } from '../ui/Icon';
import { FullScreen } from '../ui/parts';
import type { KidView } from './Home';

interface Props {
  kids: KidView[];
  leave: Leave | null;
  /** Everyone's clothing for today from the weather (lib/clothing). */
  clothing?: readonly { icon: string; label: string }[];
  onClose: () => void;
}

/** Time to go (TimeToGo.dc.html), shown at leave time (trigger: `shouldShowTimeToGo`). */
export function TimeToGo({ kids, leave, clothing = [], onClose }: Props) {
  useEffect(() => focusDefault(), []);
  // OK, Back or 10 minutes returns home.
  useEffect(() => {
    const t = setTimeout(onClose, TIME_TO_GO_MS);
    return () => clearTimeout(t);
  }, [onClose]);

  const line = leave?.destination
    ? `${leave.destination} starts at ${leave.label}.`
    : "Let's go, team!";
  const things = [...BEFORE_THE_DOOR, ...clothing].slice(0, 10);

  return (
    <FullScreen label="Time to go" tone="leaf">
      {/* The whole screen is one D-pad target, so OK anywhere returns home. */}
      <Focusable className="fs-hit go-screen" isDefault onClick={onClose} aria-label="Back to home">
        <span className="door-arch" aria-hidden>
          <span className="door-opening">
            <span className="door-sun">
              <SunFace face="joy" size={330} />
            </span>
          </span>
        </span>
        <span className="go-words">
          <span className="go-title">Time to go!</span>
          <span className="go-sub">{line}</span>
          <span className="go-label">Before the door</span>
          <span className={things.length > 4 ? 'door-things many' : 'door-things'}>
            {things.map((c) => (
              <span key={c.label} className="door-thing">
                <Icon name={c.icon} size={things.length > 4 ? 72 : 96} stroke={1.9} />
                {c.label}
              </span>
            ))}
          </span>
          <span className="go-bye">
            {kids.slice(0, 4).map((k, i) => (
              <Buddy key={k.id} shape={k.buddy} color={k.color} index={i} face="joy" size={76} />
            ))}
            <span>Have a great day. Cartoons are done for now.</span>
          </span>
        </span>
      </Focusable>
    </FullScreen>
  );
}
