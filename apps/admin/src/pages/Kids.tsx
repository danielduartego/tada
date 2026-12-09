import { ageInYears, kidDoc, kidShade, ymd } from '@tada/shared';
import type { FamilyData } from '../lib/live';
import { reorder } from '../lib/order';
import { routeHash } from '../lib/routes';
import { useSave } from '../lib/save';
import { Buddy } from '../ui/brand';
import { Icon } from '../ui/Icon';
import { SubHead } from '../ui/parts';
import { useReorder } from '../ui/useReorder';
import { GrowingUpToday } from './GrowingUp';

/** Kids (AdminKids.dc.html): the kids in TV order, Add a kid, and Growing up today. */
export function Kids({ familyId, family, kids }: FamilyData) {
  const save = useSave();
  const today = ymd(new Date(), family.timezone);
  const { rowProps, handleProps } = useReorder(kids.length, (from, to) =>
    save(reorder((id) => kidDoc(familyId, id), kids, from, to)),
  );

  return (
    <>
      <SubHead title="Kids" back={{ page: 'settings' }} />
      <div className="body">
        {kids.length > 0 && <p className="lead">Order here is the order on the TV.</p>}
        {kids.length > 0 && (
          <ul className="list">
            {kids.map((k, i) => {
              const { ref, style, dragging } = rowProps(i);
              return (
                <li
                  key={k.id}
                  ref={ref}
                  style={style}
                  className={dragging ? 'item dragging' : 'item'}
                >
                  <button {...handleProps(i, k.name)} />
                  <a className="item-link" href={routeHash({ page: 'kidEdit', id: k.id })}>
                    <Buddy
                      shape={k.buddy}
                      color={kidShade(k.color, i).base}
                      index={i}
                      face="smile"
                      size={44}
                    />
                    <span className="grow">
                      <span className="title">{k.name}</span>
                      <span className="sub">
                        {k.birthday ? `Age ${ageInYears(k.birthday, today)}` : 'No birthday yet'}
                      </span>
                    </span>
                    <span className="chev">
                      <Icon name="next" size={22} />
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
        <a className="btn primary" href={routeHash({ page: 'kidAdd' })}>
          <span className="plus">
            <Icon name="plus" size={22} stroke={2.6} />
          </span>
          {kids.length ? 'Add a kid' : 'Add your first kid'}
        </a>
        <GrowingUpToday kids={kids} today={today} />
      </div>
    </>
  );
}
