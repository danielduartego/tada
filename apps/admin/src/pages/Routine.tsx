import { doc, updateDoc } from 'firebase/firestore';
import { taskDoc } from '@tada/shared';
import { db } from '../lib/firebase';
import type { FamilyData } from '../lib/live';
import { reorder } from '../lib/order';
import { routeHash } from '../lib/routes';
import { useSave } from '../lib/save';
import { voiceStatus } from '../lib/summaries';
import { Icon } from '../ui/Icon';
import { Head, Switch } from '../ui/parts';
import { useReorder } from '../ui/useReorder';

/** Morning routine (AdminRoutine.dc.html): the shared task list, in TV order. */
export function Routine({ familyId, tasks }: FamilyData) {
  const save = useSave();
  const active = tasks.filter((t) => t.active).length;
  const { rowProps, handleProps } = useReorder(tasks.length, (from, to) =>
    save(reorder((id) => taskDoc(familyId, id), tasks, from, to)),
  );

  return (
    <>
      <Head title="Morning routine" lead="Same list for every kid, in the order the TV shows it." />
      <div className="body">
        {active > 6 && <p className="error">Little kids do best with 4 to 6 tasks.</p>}
        {tasks.length > 0 && (
          <ul className="list">
            {tasks.map((t, i) => {
              const { ref, style, dragging } = rowProps(i);
              return (
                <li
                  key={t.id}
                  ref={ref}
                  style={style}
                  className={`item${t.active ? '' : ' off'}${dragging ? ' dragging' : ''}`}
                >
                  <button {...handleProps(i, t.label)} />
                  <a className="item-link" href={routeHash({ page: 'taskEdit', id: t.id })}>
                    <span className="well">
                      <Icon name={t.icon} size={28} />
                    </span>
                    <span className="grow">
                      <span className="title">{t.label}</span>
                      <span className="voice-line">
                        <Icon name="mic" size={14} />
                        {voiceStatus(t)}
                      </span>
                    </span>
                  </a>
                  <Switch
                    on={t.active}
                    label={`${t.label} on the TV`}
                    onChange={(on) =>
                      save(updateDoc(doc(db, taskDoc(familyId, t.id)), { active: on }))
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
        <a className="btn primary" href={routeHash({ page: 'taskAdd' })}>
          <span className="plus">
            <Icon name="plus" size={22} stroke={2.6} />
          </span>
          {tasks.length ? 'Add a task' : 'Add your first task'}
        </a>
        <p className="note">Changes show on the TV right away.</p>
      </div>
    </>
  );
}
