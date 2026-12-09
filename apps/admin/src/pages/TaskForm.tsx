import { useState, type FormEvent } from 'react';
import { collection, deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';
import { TASK_ICONS, taskDoc, tasksCol, type Task, type TaskIcon } from '@tada/shared';
import { db } from '../lib/firebase';
import type { FamilyData } from '../lib/live';
import { nextOrder } from '../lib/order';
import { routeHash } from '../lib/routes';
import { useSave } from '../lib/save';
import { removeTaskAudio } from '../lib/taskAudio';
import { Icon } from '../ui/Icon';
import { IconPicker, SavedText, SubHead, Switch } from '../ui/parts';
import { TaskVoice } from './TaskVoice';

const MAX_LABEL = 24;
const go = (hash: string) => {
  location.hash = hash;
};

/** Add a task (AdminTaskAdd.dc.html); then its page opens to record a voice. */
export function TaskAdd({ familyId, tasks }: FamilyData) {
  const save = useSave();
  const used = new Set(tasks.map((t) => t.icon));
  const [label, setLabel] = useState('');
  const [icon, setIcon] = useState<TaskIcon | null>(null);
  const pick = icon ?? TASK_ICONS.find((i) => !used.has(i)) ?? TASK_ICONS[0];

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    const task: Task = { label: label.trim(), icon: pick, order: nextOrder(tasks), active: true };
    // An id up front, so the new task's page opens at once (even offline).
    const ref = doc(collection(db, tasksCol(familyId)));
    save(setDoc(ref, task));
    go(routeHash({ page: 'taskEdit', id: ref.id }));
  };

  return (
    <>
      <SubHead title="Add a task" back={{ page: 'routine' }} />
      <form className="body" onSubmit={add}>
        <section className="card">
          <label className="field">
            <span className="label">Label</span>
            <input
              className="input"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              maxLength={MAX_LABEL}
              placeholder="Brush hair"
              required
            />
          </label>
          <IconPicker icons={TASK_ICONS} value={pick} onPick={(i) => setIcon(i as TaskIcon)} />
        </section>
        <p className="note center">Add it, then open the task to record your own voice.</p>
        <button className="btn primary">
          <span className="plus">
            <Icon name="plus" size={22} stroke={2.6} />
          </span>
          Add task
        </button>
      </form>
    </>
  );
}

/** Edit a task (AdminTaskEdit.dc.html): label, icon, voice, on the TV, delete. */
export function TaskEdit({ familyId, tasks, taskId }: FamilyData & { taskId: string }) {
  const save = useSave();
  const task = tasks.find((t) => t.id === taskId);
  if (!task)
    return (
      <>
        <SubHead title="Task" back={{ page: 'routine' }} />
        <div className="body">
          <p className="note">This task isn't in the routine any more.</p>
        </div>
      </>
    );
  const ref = doc(db, taskDoc(familyId, task.id));

  const remove = () => {
    if (!confirm(`Delete "${task.label}" from the routine?`)) return;
    go(routeHash({ page: 'routine' }));
    // The clip first: once the task is gone the TV never asks for it.
    save(
      (task.audioUrl ? removeTaskAudio(familyId, task.id) : Promise.resolve()).then(() =>
        deleteDoc(ref),
      ),
    );
  };

  return (
    <>
      <SubHead title={task.label} back={{ page: 'routine' }} />
      <div className="body">
        <section className="card">
          <SavedText
            label="Label"
            value={task.label}
            maxLength={MAX_LABEL}
            onSave={(label) => save(updateDoc(ref, { label }))}
          />
          <IconPicker
            icons={TASK_ICONS}
            value={task.icon}
            onPick={(icon) => save(updateDoc(ref, { icon }))}
          />
        </section>
        <TaskVoice familyId={familyId} task={task} />
        <section className="card">
          <div className="row">
            <span className="grow">
              <span className="title">Show on the TV</span>
              <span className="sub">Off keeps the task but hides it.</span>
            </span>
            <Switch
              on={task.active}
              label={`${task.label} on the TV`}
              onChange={(active) => save(updateDoc(ref, { active }))}
            />
          </div>
        </section>
        <button type="button" className="btn danger" onClick={remove}>
          Delete task
        </button>
      </div>
    </>
  );
}
