import { useState } from 'react';
import { deleteField, doc, updateDoc } from 'firebase/firestore';
import {
  GAME_VOICE_KEYS,
  familyDoc,
  gameVoiceDoc,
  gameVoiceSettings,
  isVoiceId,
  voiceProgressText,
  type Family,
  type GameVoiceManifest,
} from '@tada/shared';
import { generateGameVoice, previewGameVoice } from '../lib/api';
import { db } from '../lib/firebase';
import { errorText } from '../lib/format';
import { useLiveDoc } from '../lib/live';
import { useSave } from '../lib/save';
import { Icon } from '../ui/Icon';

/**
 * Cartoons and games › Team Quest › Game voice (TASK-020): an ElevenLabs voice id, ▶ Preview
 * (a sample line from previewGameVoice, not saved) and Save, which stores settings.gameVoice
 * and makes every line (generateGameVoice, a batch per call) with progress. The API key
 * lives only in the functions.
 */
export function GameVoice({ familyId, family }: { familyId: string; family: Family }) {
  const save = useSave();
  const current = gameVoiceSettings(family);
  const [voiceId, setVoiceId] = useState(current?.voiceId ?? '');
  const [busy, setBusy] = useState<'preview' | 'making' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const manifest = useLiveDoc<GameVoiceManifest>(
    gameVoiceDoc(familyId, current?.voiceId ?? 'none'),
  );
  const id = voiceId.trim();
  const valid = isVoiceId(id);

  const preview = async () => {
    setProblem(null);
    setBusy('preview');
    try {
      const r = await previewGameVoice({ voiceId: id });
      await new Audio(`data:audio/mpeg;base64,${r.audio}`).play();
    } catch (e) {
      setProblem(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const make = async () => {
    setProblem(null);
    setBusy('making');
    try {
      if (id !== current?.voiceId)
        await updateDoc(doc(db, familyDoc(familyId)), { 'settings.gameVoice': { voiceId: id } });
      // One batch per call; keep going until every line (and name) is made.
      for (let i = 0; i < 20; i++) {
        const r = await generateGameVoice();
        setLeft(r.remaining);
        if (r.remaining === 0) break;
      }
    } catch (e) {
      setProblem(errorText(e));
    } finally {
      setBusy(null);
      setLeft(null);
    }
  };

  const m = current ? (manifest ?? null) : null;
  const made = m ? GAME_VOICE_KEYS.filter((k) => m.lines?.[k]).length : 0;
  const status =
    busy === 'making'
      ? left === null
        ? `Making ${GAME_VOICE_KEYS.length - made} lines…`
        : left === 0
          ? 'Ready'
          : `Making ${left} lines…`
      : m
        ? voiceProgressText(made, GAME_VOICE_KEYS.length, m.status)
        : null;

  return (
    <div className="game-voice">
      <label className="field">
        <span className="label">Game voice (ElevenLabs voice ID)</span>
        <input
          className="input"
          value={voiceId}
          onChange={(e) => setVoiceId(e.target.value)}
          placeholder="e.g. EXAVITQu4vr4xnSDxMaL"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
      </label>
      <div className="btn-row">
        <button
          type="button"
          className="btn"
          disabled={!valid || busy !== null}
          onClick={() => void preview()}
        >
          <Icon name="play" size={20} />
          {busy === 'preview' ? 'Playing…' : 'Preview'}
        </button>
        <button
          type="button"
          className="btn primary"
          disabled={!valid || busy !== null}
          onClick={() => void make()}
        >
          Save
        </button>
      </div>
      {status && (
        <p className="voice-state" data-voice-status="">
          {status}
        </p>
      )}
      {problem && <p className="error">{problem}</p>}
      <p className="note">
        Team Quest says every question, praise line and name in this voice. Lines not made yet use
        the built-in voice.
        {current && (
          <>
            {' '}
            <button
              type="button"
              className="text-btn"
              disabled={busy !== null}
              onClick={() =>
                save(
                  updateDoc(doc(db, familyDoc(familyId)), {
                    'settings.gameVoice': deleteField(),
                  }).then(() => setVoiceId('')),
                )
              }
            >
              Use the built-in voice
            </button>
          </>
        )}
      </p>
    </div>
  );
}
