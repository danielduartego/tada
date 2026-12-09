import { useState, type FormEvent } from 'react';
import {
  FieldPath,
  collection,
  deleteField,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { FLAGS, daysCol, kidDoc, kidShade, kidsCol, ymd, type Day, type Kid } from '@tada/shared';
import { db } from '../lib/firebase';
import { BUDDY_OPTIONS, buddyIndex, daysWithKid, kidDeletePlan, nextBuddy } from '../lib/kids';
import type { FamilyData } from '../lib/live';
import { nextOrder } from '../lib/order';
import { routeHash } from '../lib/routes';
import { useSave } from '../lib/save';
import { Buddy } from '../ui/brand';
import { Icon } from '../ui/Icon';
import { BuddyPicker, SavedText, SubHead } from '../ui/parts';
import { NameVoice } from './NameVoice';
import { TeamQuestCard } from './TeamQuestCard';

/**
 * Removes a kid, their progress from every day doc and their Team Quest progress, in
 * batches (kidDeletePlan). The kid goes in the last batch.
 */
async function deleteKid(familyId: string, kidId: string): Promise<void> {
  const days = await getDocs(collection(db, daysCol(familyId)));
  const ids = daysWithKid(
    days.docs.map((d) => ({ id: d.id, data: d.data() as Partial<Day> })),
    kidId,
  );
  for (const group of kidDeletePlan(familyId, kidId, ids)) {
    const batch = writeBatch(db);
    for (const w of group) {
      if (w.op === 'clearDay')
        batch.update(doc(db, w.path), new FieldPath('kids', kidId), deleteField());
      else batch.delete(doc(db, w.path));
    }
    await batch.commit();
  }
}

const AGE_NOTE = FLAGS.teamQuest
  ? 'The birthday sets the age for Growing up and Team Quest.'
  : 'The birthday sets the age for Growing up.';

/** Add a kid (AdminKidAdd.dc.html): name, birthday and buddy. */
export function KidAdd({ familyId, family, kids }: FamilyData) {
  const save = useSave();
  const today = ymd(new Date(), family.timezone);
  const [name, setName] = useState('');
  const [birthday, setBirthday] = useState('');
  const [picked, setPicked] = useState<number | null>(null);
  const choice = picked ?? buddyIndex(nextBuddy(kids.map((k) => k.buddy)));
  const buddy = BUDDY_OPTIONS[choice] ?? BUDDY_OPTIONS[0]!;

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !birthday) return;
    const kid: Kid = {
      name: name.trim(),
      birthday,
      avatar: '',
      color: buddy.color,
      buddy: buddy.shape,
      order: nextOrder(kids),
    };
    save(setDoc(doc(collection(db, kidsCol(familyId))), kid));
    location.hash = routeHash({ page: 'kids' });
  };

  return (
    <>
      <SubHead title="Add a kid" back={{ page: 'kids' }} />
      <form className="body" onSubmit={add}>
        <section className="card">
          <label className="field">
            <span className="label">Name</span>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={30}
              placeholder="Theo"
              required
            />
          </label>
          <label className="field">
            <span className="label">Birthday</span>
            <input
              className="input"
              type="date"
              value={birthday}
              max={today}
              onChange={(e) => setBirthday(e.target.value)}
              required
            />
          </label>
          <BuddyPicker value={choice} onPick={(b) => setPicked(buddyIndex(b.shape))} />
        </section>
        <p className="note">{AGE_NOTE}</p>
        <button className="btn primary">
          <span className="plus">
            <Icon name="plus" size={22} stroke={2.6} />
          </span>
          Add kid
        </button>
      </form>
    </>
  );
}

/** Edit a kid (AdminKidEdit.dc.html): name, birthday, buddy, Team Quest (FLAGS.teamQuest), delete. */
export function KidEdit({ familyId, family, kids, kidId }: FamilyData & { kidId: string }) {
  const save = useSave();
  const index = kids.findIndex((k) => k.id === kidId);
  const kid = kids[index];
  if (!kid)
    return (
      <>
        <SubHead title="Kid" back={{ page: 'kids' }} />
        <div className="body">
          <p className="note">This kid isn't in the family any more.</p>
        </div>
      </>
    );
  const today = ymd(new Date(), family.timezone);
  const ref = doc(db, kidDoc(familyId, kid.id));
  const shade = kidShade(kid.color, index);

  const remove = () => {
    if (
      !confirm(`Delete ${kid.name}? All of ${kid.name}'s progress, on every day, is removed too.`)
    )
      return;
    location.hash = routeHash({ page: 'kids' });
    save(deleteKid(familyId, kid.id));
  };

  return (
    <>
      <SubHead title={kid.name} back={{ page: 'kids' }} />
      <div className="body">
        <div className="hero" style={{ background: shade.tint }} aria-hidden>
          <Buddy shape={kid.buddy} color={shade.base} index={index} face="joy" size={100} />
        </div>
        <section className="card">
          <SavedText
            label="Name"
            value={kid.name}
            maxLength={30}
            onSave={(name) => save(updateDoc(ref, { name }))}
          />
          <label className="field">
            <span className="label">Birthday</span>
            <input
              className="input"
              type="date"
              value={kid.birthday}
              max={today}
              onChange={(e) => e.target.value && save(updateDoc(ref, { birthday: e.target.value }))}
            />
          </label>
          <BuddyPicker
            value={buddyIndex(kid.buddy)}
            onPick={(b) => save(updateDoc(ref, { buddy: b.shape, color: b.color }))}
          />
        </section>
        {FLAGS.teamQuest && (
          <>
            <NameVoice familyId={familyId} kid={kid} />
            <TeamQuestCard familyId={familyId} kid={kid} timeZone={family.timezone} />
          </>
        )}
        <button type="button" className="btn danger" onClick={remove}>
          Delete {kid.name}
        </button>
        <p className="note center">Deleting removes all of {kid.name}'s progress, on every day.</p>
      </div>
    </>
  );
}
