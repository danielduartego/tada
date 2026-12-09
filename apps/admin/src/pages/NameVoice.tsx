import { useState } from 'react';
import { deleteField, doc, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { NAME_VOICE_TEXT, kidDoc, kidNameAudioPath, nameVoiceState, type Kid } from '@tada/shared';
import { baseType } from '../lib/audio';
import { db, storage } from '../lib/firebase';
import type { WithId } from '../lib/live';
import { useSave } from '../lib/save';
import { ClipButtons, VoicePlayer } from './clipInput';

/**
 * Edit a kid: the clip Team Quest says before each of their turns (TASK-018). It's made
 * automatically from the name (the kidNameVoice function, Text-to-Speech); a parent can
 * record or upload their own, which always wins, and go back to the automatic one.
 */
export function NameVoice({ familyId, kid }: { familyId: string; kid: WithId<Kid> }) {
  const save = useSave();
  const [recording, setRecording] = useState(false);
  const state = nameVoiceState(kid);

  const upload = (blob: Blob) => {
    const target = ref(storage, kidNameAudioPath(familyId, kid.id));
    save(
      uploadBytes(target, blob, { contentType: baseType(blob.type) || 'audio/webm' })
        .then(() => getDownloadURL(target))
        .then((nameAudioUrl) =>
          updateDoc(doc(db, kidDoc(familyId, kid.id)), {
            nameAudioUrl,
            nameAudioBy: 'parent',
            nameAudioFor: deleteField(),
          }),
        ),
    );
  };

  const automatic = () => {
    if (!confirm(`Use the automatic voice for ${kid.name}'s name? Your recording is replaced.`))
      return;
    // The function makes the clip again (over the same file) and sets the URL.
    save(
      updateDoc(doc(db, kidDoc(familyId, kid.id)), {
        nameAudioBy: 'auto',
        nameAudioUrl: deleteField(),
        nameAudioFor: deleteField(),
      }),
    );
  };

  return (
    <section className="card name-voice">
      <h2>Name voice</h2>
      <p
        className={state === 'parent' ? 'voice-state mine' : 'voice-state'}
        data-name-voice={state}
      >
        {NAME_VOICE_TEXT[state]}
      </p>
      {kid.nameAudioUrl && state !== 'making' && (
        <VoicePlayer url={kid.nameAudioUrl} label={`${kid.name}'s name`} />
      )}
      <ClipButtons hasClip={state === 'parent'} onClip={upload} onBusy={setRecording} />
      <p className="note">
        Team Quest says it before each of {kid.name}&rsquo;s turns: &ldquo;{kid.name}, your
        turn!&rdquo; Your recording replaces the automatic voice.
      </p>
      {state === 'parent' && (
        <button type="button" className="link-danger" disabled={recording} onClick={automatic}>
          Use the automatic voice
        </button>
      )}
    </section>
  );
}
