import { useState } from 'react';
import { deleteField, doc, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { VOICE_ICONS, taskAudioPath, taskDoc, type Task, type TaskIcon } from '@tada/shared';
import { CLIP_MAX_SECONDS, baseType } from '../lib/audio';
import { db, storage } from '../lib/firebase';
import type { WithId } from '../lib/live';
import { useSave } from '../lib/save';
import { removeTaskAudio } from '../lib/taskAudio';
import { ClipButtons, VoicePlayer } from './clipInput';

/** Seconds to store on the task (rules: 0–11), or null when unknown. */
const storedSeconds = (s: number): number | null =>
  Number.isFinite(s) && s > 0 ? Math.min(CLIP_MAX_SECONDS, Math.round(s * 10) / 10) : null;

/**
 * A task's own voice clip (AdminTaskEdit.dc.html): record with the phone's mic (up to
 * 10 s) or upload a short audio file. Stored at families/{fid}/audio/{taskId} with its
 * length in `audioSeconds`; the TV plays it instead of the built-in prompt.
 */
export function TaskVoice({ familyId, task }: { familyId: string; task: WithId<Task> }) {
  const save = useSave();
  const [recording, setRecording] = useState(false);
  const builtIn = (VOICE_ICONS as readonly TaskIcon[]).includes(task.icon);

  const upload = (blob: Blob, seconds: number) => {
    const contentType = baseType(blob.type) || 'audio/webm';
    const target = ref(storage, taskAudioPath(familyId, task.id));
    const s = storedSeconds(seconds);
    save(
      uploadBytes(target, blob, { contentType })
        .then(() => getDownloadURL(target))
        .then((audioUrl) =>
          updateDoc(doc(db, taskDoc(familyId, task.id)), {
            audioUrl,
            audioSeconds: s ?? deleteField(),
          }),
        ),
    );
  };

  const remove = () => {
    if (
      !confirm(
        `Remove your voice for "${task.label}"? ${builtIn ? 'The TV goes back to the built-in voice.' : 'The TV says nothing for it.'}`,
      )
    )
      return;
    save(
      removeTaskAudio(familyId, task.id).then(() =>
        updateDoc(doc(db, taskDoc(familyId, task.id)), {
          audioUrl: deleteField(),
          audioSeconds: deleteField(),
        }),
      ),
    );
  };

  return (
    <section className="card">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2>Voice</h2>
        <span className={task.audioUrl ? 'voice-state mine' : 'voice-state'}>
          {task.audioUrl ? 'Your voice' : builtIn ? 'Built-in voice' : 'No voice yet'}
        </span>
      </div>
      {task.audioUrl && <VoicePlayer url={task.audioUrl} seconds={task.audioSeconds} />}
      <ClipButtons hasClip={!!task.audioUrl} onClip={upload} onBusy={setRecording} />
      <p className="note">
        Up to 10 seconds. The TV plays your clip
        {builtIn ? ' instead of the built-in voice.' : ' when this task comes up.'}
      </p>
      {task.audioUrl && (
        <button type="button" className="link-danger" disabled={recording} onClick={remove}>
          Remove my voice
        </button>
      )}
    </section>
  );
}
