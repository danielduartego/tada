import {
  DEVELOPMENT_AREAS,
  DEVELOPMENT_KINDS,
  contentItems,
  developmentContentDoc,
  growingUpToday,
  kidShade,
  type DevelopmentContent,
  type Kid,
} from '@tada/shared';
import type { WithId } from '../lib/live';
import { useLiveDoc } from '../lib/live';
import { Icon } from '../ui/Icon';

/** Read-only: the Growing up item each kid sees on the TV today (same pick as the TV). */
export function GrowingUpToday({ kids, today }: { kids: WithId<Kid>[]; today: string }) {
  const c3 = useLiveDoc<DevelopmentContent>(developmentContentDoc('3y'));
  const c4 = useLiveDoc<DevelopmentContent>(developmentContentDoc('4y'));
  const c5 = useLiveDoc<DevelopmentContent>(developmentContentDoc('5y'));
  if (kids.length === 0) return null;
  const loading = c3 === undefined || c4 === undefined || c5 === undefined;
  const rows = growingUpToday(
    kids,
    { '3y': contentItems(c3), '4y': contentItems(c4), '5y': contentItems(c5) },
    today,
  );

  return (
    <section className="card">
      <h2>Growing up today</h2>
      <p className="note">
        One idea for each kid, matched to their age. The TV shows the same one all day.
      </p>
      {loading ? (
        <p className="note">Loading…</p>
      ) : (
        rows.map(({ kid, ageKey, item }) => {
          const shade = kidShade(kid.color, kids.indexOf(kid));
          return (
            <div key={kid.id} className="growing-item">
              <span
                className="well"
                style={item ? { background: shade.base, color: shade.onBase } : undefined}
              >
                <Icon name={item?.icon ?? 'star'} size={26} />
              </span>
              <span className="grow">
                <span className="eyebrow" style={{ color: shade.text }}>
                  {kid.name}
                  {item &&
                    `, ${DEVELOPMENT_AREAS[item.area].toLowerCase()}, ${DEVELOPMENT_KINDS[item.kind].toLowerCase()}`}
                </span>
                {item ? (
                  <>
                    <span className="growing-title">{item.title}</span>
                    <span className="sub">{item.body}</span>
                  </>
                ) : (
                  <span className="sub">
                    {ageKey ? 'Nothing for this age yet.' : 'Add a birthday to see ideas.'}
                  </span>
                )}
              </span>
            </div>
          );
        })
      )}
    </section>
  );
}
