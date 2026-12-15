import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  FLAGS,
  addDays,
  familyDoc,
  gameSettings,
  videoDoc,
  videosCol,
  ymd,
  type UnlockRule,
  type Video,
} from '@tada/shared';
import { db } from '../lib/firebase';
import { gameSettingsPatch, stepRounds } from '../lib/game';
import { unlockLabels } from '../lib/kids';
import { useDaysSince, useNow, type FamilyData, type WithId } from '../lib/live';
import { nextOrder, reorder } from '../lib/order';
import { useSave } from '../lib/save';
import {
  checkChange,
  checkSummary,
  oembedStatus,
  verdict,
  videoWarning,
  type Verdict,
} from '../lib/videoCheck';
import { frameCheck } from '../lib/ytFrame';
import { WATCHED_DAYS, watchedLately } from '../lib/watched';
import { MAX_TITLE, fetchVideoTitle, parseYouTube, thumbnailUrl } from '../lib/youtube';
import { Icon } from '../ui/Icon';
import { Stepper, SubHead, Switch } from '../ui/parts';
import { GameVoice } from './GameVoice';
import { useReorder } from '../ui/useReorder';

/**
 * Cartoons and games (AdminCartoons.dc.html): minutes a day, the unlock rule and the
 * Team Quest (on or off, rounds a day; FLAGS.teamQuest) and the video list.
 */
export function Cartoons({ familyId, family, kids, videos }: FamilyData) {
  const save = useSave();
  const ref = doc(db, familyDoc(familyId));
  const labels = unlockLabels(kids.map((k) => k.name));
  const rule = family.settings.unlockRule;
  const game = gameSettings(family);
  const { rowProps, handleProps } = useReorder(videos.length, (from, to) =>
    save(reorder((id) => videoDoc(familyId, id), videos, from, to)),
  );

  return (
    <>
      <SubHead title="Cartoons and games" back={{ page: 'settings' }} />
      <div className="body">
        <p className="lead">Both unlock on the TV when the routine is done.</p>
        <section className="card">
          <div className="row">
            <span className="grow" style={{ fontWeight: 600 }}>
              Minutes a day
            </span>
            <Stepper
              label="Minutes a day"
              value={family.settings.cartoonMinutes}
              min={5}
              max={60}
              step={5}
              unit=" min"
              onChange={(m) => save(updateDoc(ref, { 'settings.cartoonMinutes': m }))}
            />
          </div>
          <fieldset className="choices">
            <legend>Unlock</legend>
            {(['both', 'perKid'] as UnlockRule[]).map((r) => (
              <label key={r} className="choice">
                <input
                  type="radio"
                  name="unlock"
                  checked={rule === r}
                  onChange={() => save(updateDoc(ref, { 'settings.unlockRule': r }))}
                />
                {labels[r]}
              </label>
            ))}
          </fieldset>
        </section>

        {FLAGS.teamQuest && (
          <section className="card" aria-label="Team Quest">
            <div className="row">
              <span className="well ink" aria-hidden>
                <Icon name="rocket" size={26} />
              </span>
              <span className="grow">
                <span className="title">Team Quest</span>
                <span className="sub">A learning game the kids play together</span>
              </span>
              <Switch
                on={game.enabled}
                label="Team Quest"
                onChange={(enabled) =>
                  save(updateDoc(ref, gameSettingsPatch({ ...game, enabled })))
                }
              />
            </div>
            {game.enabled && (
              <div className="row">
                <span className="grow" style={{ fontWeight: 600 }}>
                  Rounds a day
                </span>
                <Stepper
                  label="Rounds a day"
                  value={game.roundsPerDay}
                  min={1}
                  max={5}
                  onChange={(n) =>
                    save(
                      updateDoc(
                        ref,
                        gameSettingsPatch({
                          ...game,
                          roundsPerDay: stepRounds(n, 0),
                        }),
                      ),
                    )
                  }
                />
              </div>
            )}
            {game.enabled && <GameVoice familyId={familyId} family={family} />}
          </section>
        )}

        <section className="card">
          <h2>Videos</h2>
          <p className="note">Every video gets a turn before one comes back.</p>
          {videos.length === 0 ? (
            <p className="note">No videos yet. Paste a YouTube link below.</p>
          ) : (
            <ul className="list" style={{ gap: 4 }}>
              {videos.map((v, i) => {
                const { ref: rowRef, style, dragging } = rowProps(i);
                return (
                  <li
                    key={v.id}
                    ref={rowRef}
                    style={{ ...style, padding: '4px 0', background: 'var(--card)' }}
                    className={dragging ? 'item dragging' : 'item'}
                  >
                    <button {...handleProps(i, v.title)} />
                    <img className="thumb" src={thumbnailUrl(v.youtubeId)} alt="" loading="lazy" />
                    <div className="video-main">
                      <VideoTitle
                        video={v}
                        onSave={(title) =>
                          save(updateDoc(doc(db, videoDoc(familyId, v.id)), { title }))
                        }
                      />
                      {v.tvError && (
                        <span className="video-warning" role="note">
                          {videoWarning(v.tvError)}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="x"
                      aria-label={`Remove ${v.title}`}
                      onClick={() =>
                        confirm(`Remove "${v.title}"?`) &&
                        save(deleteDoc(doc(db, videoDoc(familyId, v.id))))
                      }
                    >
                      <Icon name="close" size={22} stroke={2.6} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {videos.length > 0 && <CheckVideos familyId={familyId} videos={videos} />}
        </section>
        <AddVideo familyId={familyId} videos={videos} />
        <WatchedLately familyId={familyId} timeZone={family.timezone} videos={videos} />
      </div>
    </>
  );
}

/**
 * Check videos (TASK-026): oEmbed and a hidden player for each video, one at a time; flags
 * the ones that can't play on the TV and clears flags that no longer apply.
 */
function CheckVideos({ familyId, videos }: { familyId: string; videos: WithId<Video>[] }) {
  const save = useSave();
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!host.current) return;
    setBusy(true);
    const results: Verdict[] = [];
    try {
      for (const [i, v] of videos.entries()) {
        setStatus(`Checking ${i + 1} of ${videos.length}…`);
        const o = await oembedStatus(v.youtubeId);
        // No need to load a player for a video oEmbed already says is gone.
        const f = o === 'ok' ? await frameCheck(host.current, v.youtubeId) : 'unknown';
        const r = verdict(o, f);
        results.push(r);
        const change = checkChange(v, r);
        const ref = doc(db, videoDoc(familyId, v.id));
        if (change === 'clear') save(updateDoc(ref, { tvError: deleteField() }));
        else if (change)
          save(
            updateDoc(ref, {
              tvError: { code: change.set.code, at: serverTimestamp(), by: 'check' },
            }),
          );
      }
      setStatus(checkSummary(results));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="check-videos">
      <button type="button" className="btn" disabled={busy} onClick={() => void run()}>
        <Icon name="tv" size={20} />
        {busy ? 'Checking…' : 'Check videos'}
      </button>
      {status && (
        <p className="note" aria-live="polite">
          {status}
        </p>
      )}
      <div ref={host} className="check-frame" aria-hidden />
    </div>
  );
}

/** Which cartoons played on each of the last days (TASK-045). */
function WatchedLately({
  familyId,
  timeZone,
  videos,
}: {
  familyId: string;
  timeZone: string;
  videos: WithId<Video>[];
}) {
  const today = ymd(new Date(useNow()), timeZone);
  const days = useDaysSince(familyId, addDays(today, 1 - WATCHED_DAYS));
  if (!days) return null;
  const watched = watchedLately(days, videos, today);
  return (
    <section className="card">
      <h2>Watched lately</h2>
      {watched.length === 0 && <p className="note">No cartoons in the last {WATCHED_DAYS} days.</p>}
      {watched.map((d) => (
        <div key={d.day}>
          <h3 className="label">{d.label}</h3>
          <p className="note">{d.titles.join(', ')}</p>
        </div>
      ))}
    </section>
  );
}

/** The video's title, edited in place; saves on blur or Enter. */
function VideoTitle({ video, onSave }: { video: WithId<Video>; onSave: (t: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const t = draft.trim();
    setDraft(null);
    if (t && t !== video.title) onSave(t);
  };
  return (
    <input
      className="video-title"
      aria-label="Video title"
      value={draft ?? video.title}
      maxLength={80}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
    />
  );
}

function AddVideo({ familyId, videos }: { familyId: string; videos: WithId<Video>[] }) {
  const save = useSave();
  const [link, setLink] = useState('');
  const [title, setTitle] = useState('');
  /** The id whose title lookup has finished. */
  const [looked, setLooked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Fill the title from YouTube (oEmbed) once the link holds a video id. Typing a title
  // first, or a failed fetch, leaves the field as it is.
  const parsed = parseYouTube(link);
  const id = parsed.ok ? parsed.id : null;
  useEffect(() => {
    if (!id) return;
    let stale = false;
    void fetchVideoTitle(id).then((t) => {
      if (stale) return;
      setLooked(id);
      if (t) setTitle((cur) => cur || t);
    });
    return () => {
      stale = true;
    };
  }, [id]);
  const fetching = id !== null && looked !== id;

  const add = (e: FormEvent) => {
    e.preventDefault();
    const r = parseYouTube(link);
    if (!r.ok) return setError(r.error);
    if (videos.some((v) => v.youtubeId === r.id))
      return setError('That video is already on the list.');
    setError(null);
    const video: Video = {
      youtubeId: r.id,
      title: title.trim() || `Video ${videos.length + 1}`,
      order: nextOrder(videos),
    };
    save(setDoc(doc(collection(db, videosCol(familyId))), video));
    setLink('');
    setTitle('');
  };

  return (
    <form className="card" onSubmit={add}>
      <label className="field">
        <span className="label">YouTube link</span>
        <input
          className="input"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="https://youtu.be/…"
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          required
        />
      </label>
      {id && (
        <label className="field">
          <span className="label">Title</span>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={fetching ? 'Getting the title…' : `Video ${videos.length + 1}`}
            maxLength={MAX_TITLE}
          />
        </label>
      )}
      {error && <p className="error">{error}</p>}
      <button className="btn primary">
        <span className="plus">
          <Icon name="plus" size={22} stroke={2.6} />
        </span>
        Add video
      </button>
    </form>
  );
}
