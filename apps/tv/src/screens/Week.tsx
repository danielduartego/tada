import { useEffect, useState } from 'react';
import { timeLabel, type EventView } from '@tada/shared';
import { weekColumns, type WeekFilter } from '../lib/week';
import { Focusable } from '../nav/Focusable';
import { focusDefault } from '../nav/useSpatialNav';
import { Buddy, SunFace } from '../ui/brand';
import { Icon } from '../ui/Icon';
import { FullScreen } from '../ui/parts';
import type { KidView } from './Home';

interface Props {
  events: EventView[];
  kids: KidView[];
  today: string;
  tz: string;
  onClose: () => void;
}

/** Up to this many events per day; the rest are counted. */
const PER_DAY = 4;

/**
 * This week (ThisWeek.dc.html): today and the next six days. The buddies at the top filter
 * by kid (their own events plus everyone's); Everyone shows all. Back closes.
 */
export function Week({ events, kids, today, tz, onClose }: Props) {
  const [filter, setFilter] = useState<WeekFilter>('all');
  useEffect(() => focusDefault(), []);
  const cols = weekColumns(events, today, tz, filter);
  const kidOf = (e: EventView) =>
    e.kidIds.length === 1 ? kids.find((k) => k.id === e.kidIds[0]) : undefined;

  return (
    <FullScreen label="This week" tone="paper">
      <div className="week">
        <header className="week-head">
          <h1 className="screen-title">This week</h1>
          <div className="filters" role="group" aria-label="Show events for">
            {kids.slice(0, 4).map((k, i) => (
              <Focusable
                key={k.id}
                className={filter === k.id ? 'filter on' : 'filter'}
                aria-pressed={filter === k.id}
                onClick={() => setFilter(filter === k.id ? 'all' : k.id)}
              >
                <Buddy shape={k.buddy} color={k.color} index={i} size={52} />
                {k.name}
              </Focusable>
            ))}
            <Focusable
              className={filter === 'all' ? 'filter on' : 'filter'}
              aria-pressed={filter === 'all'}
              isDefault
              onClick={() => setFilter('all')}
            >
              <SunFace size={50} />
              Everyone
            </Focusable>
            <Focusable className="filter close" onClick={onClose} aria-label="Back to home">
              <Icon name="close" size={34} />
            </Focusable>
          </div>
        </header>
        <div className="week-cols">
          {cols.map((c) => (
            <section key={c.day} className={c.name === 'Today' ? 'week-col today' : 'week-col'}>
              <div className="week-day">
                <span className="week-name">{c.name}</span>
                <span className="week-num">{c.num}</span>
              </div>
              {c.events.length === 0 ? (
                <span className="free">Free day</span>
              ) : (
                <>
                  {c.events.slice(0, PER_DAY).map((e) => {
                    const kid = kidOf(e);
                    return (
                      <div key={e.id} className="week-event">
                        <div className="week-when">
                          <span
                            className="week-icon"
                            style={
                              kid
                                ? { background: kid.shade.base, color: kid.shade.onBase }
                                : undefined
                            }
                            aria-hidden
                          >
                            <Icon name={e.icon} size={32} />
                          </span>
                          <span className="week-time">{timeLabel(e, tz)}</span>
                        </div>
                        <span className="week-title">{e.title}</span>
                      </div>
                    );
                  })}
                  {c.events.length > PER_DAY && (
                    <span className="free">+{c.events.length - PER_DAY} more</span>
                  )}
                </>
              )}
            </section>
          ))}
        </div>
      </div>
    </FullScreen>
  );
}
