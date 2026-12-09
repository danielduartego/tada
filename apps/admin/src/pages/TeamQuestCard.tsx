import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { gameProgressDoc, type GameProgressDoc, type SkillId } from '@tada/shared';
import { db } from '../lib/firebase';
import { kidQuest, shiftLevel } from '../lib/game';
import { useLiveDoc, useNow } from '../lib/live';
import { useSave } from '../lib/save';
import { Icon } from '../ui/Icon';
import { Loading } from '../ui/parts';

/**
 * A kid's Team Quest (AdminKidEdit.dc.html): rounds played, then each skill with its
 * level in plain words and right-first-try; − and + move the level for a parent who
 * knows it's too easy or too hard. Only this kid: no comparison with the others.
 */
export function TeamQuestCard({
  familyId,
  kid,
  timeZone,
}: {
  familyId: string;
  kid: { id: string; name: string; birthday: string };
  timeZone: string;
}) {
  const save = useSave();
  const now = useNow();
  const path = gameProgressDoc(familyId, kid.id);
  const raw = useLiveDoc<GameProgressDoc>(path);
  if (raw === undefined)
    return (
      <section className="card">
        <Loading />
      </section>
    );
  const quest = kidQuest(raw, kid, now, timeZone);

  const move = (skill: SkillId, delta: -1 | 1) => {
    const progress = shiftLevel(quest.game, skill, delta);
    if (!progress) return;
    save(
      setDoc(
        doc(db, path),
        { skills: { [skill]: progress }, updatedAt: serverTimestamp() },
        { merge: true },
      ),
    );
  };

  const reset = () => {
    if (
      !confirm(
        `Reset ${kid.name}'s Team Quest progress? Levels go back to the start for their age.`,
      )
    )
      return;
    save(deleteDoc(doc(db, path)));
  };

  return (
    <section className="card quest-card" aria-label="Team Quest">
      <div className="row">
        <span className="well ink" aria-hidden>
          <Icon name="rocket" size={26} />
        </span>
        <span className="grow">
          <span className="title">Team Quest</span>
          <span className="sub">{quest.roundsText}</span>
        </span>
      </div>
      <ul className="quest-skills">
        {quest.rows.map((r) => (
          <li key={r.skill} className={r.open ? 'quest-skill' : 'quest-skill closed'}>
            <span className="grow">
              <span className="title">{r.title}</span>
              {r.open && <span className="sub">{r.levelText}</span>}
              <span className="sub">{r.detail}</span>
            </span>
            {r.open ? (
              <span className="stepper" role="group" aria-label={`${r.title} level`}>
                <button
                  type="button"
                  className="round"
                  aria-label={`${r.title}: easier`}
                  disabled={!r.canDown}
                  onClick={() => move(r.skill, -1)}
                >
                  <Icon name="minus" size={22} stroke={2.4} />
                </button>
                <button
                  type="button"
                  className="round"
                  aria-label={`${r.title}: harder`}
                  disabled={!r.canUp}
                  onClick={() => move(r.skill, 1)}
                >
                  <Icon name="plus" size={22} stroke={2.4} />
                </button>
              </span>
            ) : (
              <Icon name="lock" size={20} className="quest-lock" />
            )}
          </li>
        ))}
      </ul>
      {raw !== null && (
        <button type="button" className="text-btn" onClick={reset}>
          Reset Team Quest progress
        </button>
      )}
    </section>
  );
}
