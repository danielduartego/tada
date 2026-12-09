import { useEffect } from 'react';
import { DEVELOPMENT_AREAS, DEVELOPMENT_KINDS, type KidGrowingUp } from '@tada/shared';
import { Focusable } from '../nav/Focusable';
import { focusDefault } from '../nav/useSpatialNav';
import { Buddy, Wordmark } from '../ui/brand';
import { Icon } from '../ui/Icon';
import { kidVars } from '../ui/kidVars';
import { FullScreen } from '../ui/parts';
import type { KidView } from './Home';

interface Props {
  today: KidGrowingUp<KidView>[];
  onClose: () => void;
}

/** "for ages 3 and 5", from the kids' content buckets. */
function agesLine(today: KidGrowingUp<KidView>[]): string {
  const ages = [...new Set(today.map((t) => t.ageKey).filter(Boolean))]
    .map((a) => a!.replace('y', ''))
    .sort();
  if (ages.length === 0) return '';
  const list = ages.length === 1 ? ages[0] : `${ages.slice(0, -1).join(', ')} and ${ages.at(-1)}`;
  return ` for ${ages.length === 1 ? 'age' : 'ages'} ${list}`;
}

/** Growing up (GrowingUp.dc.html): each kid's tip or activity for today. Parents read it. */
export function GrowingUp({ today, onClose }: Props) {
  useEffect(() => focusDefault(), []);
  const many = today.length > 2;
  return (
    <FullScreen label="Growing up" tone="paper">
      <div className="growing">
        <header className="growing-head">
          <div className="growing-heading">
            <h1 className="screen-title">Growing up</h1>
            <span className="growing-lead">One idea per kid, today</span>
          </div>
          <Wordmark size={50} />
        </header>
        {today.length === 0 ? (
          <p className="growing-none">Add your kids in the tada app on your phone.</p>
        ) : (
          <main className={many ? 'growing-cards many' : 'growing-cards'}>
            {today.slice(0, 4).map(({ kid, ageKey, item }, i) => (
              <section key={kid.id} className="growing-card" style={kidVars(kid.shade)}>
                <div className="growing-who">
                  <Buddy shape={kid.buddy} color={kid.color} index={i} size={many ? 64 : 92} />
                  <div className="growing-name">
                    <span className="name">{kid.name}</span>
                    {Number.isFinite(kid.age) && <span className="age">Age {kid.age}</span>}
                  </div>
                  {item && <span className="kind-pill">{DEVELOPMENT_KINDS[item.kind]}</span>}
                </div>
                {item ? (
                  <>
                    {!many && (
                      <div className="growing-pic" aria-hidden>
                        <Icon name={item.icon} size={150} stroke={1.7} />
                      </div>
                    )}
                    <div className="growing-words">
                      <span className="area">{DEVELOPMENT_AREAS[item.area]}</span>
                      <h2 className="growing-title">{item.title}</h2>
                      <p className="growing-body">{item.body}</p>
                    </div>
                  </>
                ) : (
                  <p className="growing-none">
                    {ageKey ? 'Nothing for this age yet.' : 'Add a birthday in the tada app.'}
                  </p>
                )}
              </section>
            ))}
          </main>
        )}
        <footer className="growing-foot">
          <Focusable className="back-link" isDefault onClick={onClose}>
            <Icon name="back" size={28} stroke={2.4} />
            Back to home
          </Focusable>
          <span>From the CDC milestones{agesLine(today)}</span>
        </footer>
      </div>
    </FullScreen>
  );
}
