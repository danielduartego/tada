import { useCallback, useEffect, useReducer, useRef, useState, type CSSProperties } from 'react';
import {
  answer,
  startRound,
  type GameItem,
  type GameOption,
  type KidGame,
  type Question,
  type RoundState,
  type SkillId,
  type GameVoiceManifest,
  type LiveGame,
  type VoiceResult,
  VOICE_LIMIT_TEXT,
  isSkillId,
  liveGameDoc,
  voiceUrl,
} from '@tada/shared';
import {
  IDLE_MS,
  REPROMPT_MS,
  RIGHT_MS,
  WRONG_MS,
  acceptsPick,
  devGameLink,
  flowReducer,
  middleLive,
  newFlow,
  nextLiveIndex,
  praiseFor,
  questionLine,
  questionTitle,
  turnIdOf,
  turnLine,
  voiceAction,
  withVoice,
  type Flow,
  type VoiceLine,
} from '../lib/game';
import { loadGames, saveRound, saveTurn } from '../lib/gameSave';
import { useLiveDoc } from '../lib/live';
import { endLiveGame, publishRemoved, publishResult, publishTurn } from '../lib/liveGame';
import { appNow } from '../lib/clock';
import { gameClip, play, preloadClips, preloadUrl, sayGame, stopGameVoice } from '../lib/sound';
import { Focusable } from '../nav/Focusable';
import { focusDefault, focusElement, screenOwnsKeys } from '../nav/useSpatialNav';
import { Icon } from '../ui/Icon';
import { Buddy } from '../ui/brand';
import { GameGroup, GameThing } from '../ui/gameArt';
import { kidVars } from '../ui/kidVars';
import { FullScreen } from '../ui/parts';
import type { KidView } from './Home';

/** Registers the game's Back handler with App (true = handled). null unregisters. */
export type RegisterScreenBack = (handler: (() => boolean) | null) => void;

interface Props {
  familyId: string;
  today: string;
  timeZone: string;
  kids: KidView[];
  /** Rounds left today (live); Play again shows only while some are left. */
  roundsLeft: number;
  /** Parent mode's "Play Team Quest now": the daily cap doesn't apply. */
  ignoreCap: boolean;
  /** The family's host voice (TASK-020): generated lines; missing ones use today's clips. */
  voice: GameVoiceManifest | null;
  /** Cartoon minutes are left and there are videos: the finale offers Watch. */
  canWatch: boolean;
  registerBack: RegisterScreenBack;
  onWatch: () => void;
  onExit: () => void;
}

const rng = () => Math.random();

/**
 * Team Quest (TeamQuest.dc.html; TASK-014): Who's playing, then turns in kid order until
 * the rocket is fuelled, then the finale. One remote (TASK-018): Mila or an adult holds
 * it; each turn starts with the kid's name and the question, spoken even with Sound off.
 * Few big targets, nothing to fail. The rules of the flow are in lib/game.ts.
 */
export function TeamQuest(p: Props) {
  const { familyId, today, timeZone, kids, registerBack, onExit } = p;
  const [flow, dispatch] = useReducer(flowReducer, undefined, () => newFlow());
  const [games, setGames] = useState<Record<string, KidGame> | null>(null);
  const [players, setPlayers] = useState<string[]>(() => kids.slice(0, 4).map((k) => k.id));
  const kidById = (id: string | null | undefined) => kids.find((k) => k.id === id);
  // The latest voice manifest, read when a line is said (it may arrive after the game opens).
  const voiceRef = useRef(p.voice);
  useEffect(() => {
    voiceRef.current = p.voice;
  }, [p.voice]);
  const say = useCallback((line: VoiceLine) => sayGame(withVoice(line, voiceRef.current)), []);
  /** This screen's focus scope: its keys yield to Parent mode or a dialog above it. */
  const scopeEl = useRef<HTMLDivElement>(null);

  // ---- Answers by voice (TASK-021): this round's id for the live game's turn ids ----
  const roundId = useRef('');
  const liveGame = useLiveDoc<LiveGame>(liveGameDoc(familyId)).data;

  // ---- Load progress, preload the clips, and start (one kid, or a dev link) ----
  const dev = useRef(devGameLink(typeof location === 'undefined' ? '' : location.search));
  useEffect(() => {
    let cancelled = false;
    void loadGames(familyId, kids, appNow(), timeZone).then((g) => {
      if (!cancelled) setGames(g);
    });
    preloadClips(
      [
        'your-turn',
        'got-it',
        'yes',
        'try-again',
        'teamwork',
        'blast-off',
        'say-again',
        'pick-remote',
      ].map(gameClip),
    );
    for (const k of kids) preloadUrl(k.nameAudioUrl);
    for (const key of ['your-turn', 'got-it', 'yes', 'try-again', 'say-again', 'pick-remote'])
      preloadUrl(voiceUrl(voiceRef.current, key));
    return () => {
      cancelled = true;
      stopGameVoice();
    };
    // Once per opening: kids are read when the game starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [familyId]);

  const begin = useCallback(
    (ids: string[]) => {
      if (!games || ids.length === 0) return;
      const link = dev.current;
      const only =
        link?.kind === 'practice' && isSkillId(link.skill)
          ? { skill: link.skill as SkillId, level: link.level }
          : undefined;
      let round = startRound(ids, games, rng, only ? { only } : {});
      roundId.current = Math.random().toString(36).slice(2, 10);
      if (link?.kind === 'finale') {
        // Dev: a finished round, straight to the finale.
        while (!round.finished) round = answer(round, round.turn!.question.answer, appNow());
        dispatch({ type: 'start', round });
        dispatch({ type: 'finale' });
        return;
      }
      dispatch({ type: 'start', round });
    },
    [games],
  );

  // A one-kid family (or a dev link) skips Who's playing.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!games || autoStarted.current || flow.phase !== 'who') return;
    if (kids.length === 1 || dev.current) {
      autoStarted.current = true;
      begin(kids.slice(0, 4).map((k) => k.id));
    }
  }, [games, kids, flow.phase, begin]);

  // ---- Back: Stop playing? (ignored during feedback); leaving from Who's playing / finale ----
  useEffect(() => {
    registerBack(() => {
      dispatch({ type: 'back' });
      return true;
    });
    return () => registerBack(null);
  }, [registerBack]);

  useEffect(() => {
    if (flow.phase === 'exit') onExit();
  }, [flow.phase, onExit]);

  // ---- Save each turn as it ends; a finished round counts once ----
  const saved = useRef<RoundState['toSave']>(null);
  useEffect(() => {
    const change = flow.round?.toSave;
    if (!change || change === saved.current || flow.round?.only) return;
    saved.current = change;
    saveTurn(familyId, change);
  }, [flow.round, familyId]);
  const counted = useRef<RoundState | null>(null);
  useEffect(() => {
    if (flow.phase !== 'finale' || !flow.round || counted.current === flow.round) return;
    counted.current = flow.round;
    if (flow.counted) saveRound(familyId, today, flow.round.players);
    say([{ game: 'blast-off' }, { game: 'teamwork' }]);
  }, [flow.phase, flow.round, flow.counted, familyId, today, say]);

  // ---- Feedback runs on a timer; input waits ----
  useEffect(() => {
    const ms = flow.phase === 'right' ? RIGHT_MS : flow.phase === 'wrong' ? WRONG_MS : 0;
    if (!ms) return;
    const t = setTimeout(() => dispatch({ type: 'feedbackDone' }), ms);
    return () => clearTimeout(t);
  }, [flow.phase]);

  const promptOf = (q: Question | undefined) => (q ? gameClip(q.promptClip) : null);
  useEffect(() => {
    if (flow.phase === 'right') {
      play('cheer', 'effect'); // an effect: Sound off mutes it
      say([{ game: praiseFor((flow.round?.steps.length ?? 1) - 1) }]);
      // The next prompt loads while the card pops.
      const next = promptOf(flow.round?.turn?.question);
      if (next) preloadClips([next]);
      // …and the next turn's question in the family's voice.
      preloadUrl(voiceUrl(voiceRef.current, flow.round?.turn?.question.promptClip ?? ''));
    } else if (flow.phase === 'wrong') {
      say([{ game: 'try-again' }]);
      // The picked card leaves play: focus the nearest card still in it.
      const turn = flow.round?.turn;
      if (turn && flow.picked !== null) {
        const i = nextLiveIndex(turn.question.options.length, turn.removed, flow.picked);
        if (i !== null) focusElement(document.querySelector<HTMLElement>(`[data-card="${i}"]`));
      }
    }
    // Only on entering a phase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flow.phase]);

  // ---- A new turn: "<Name>, your turn!" and the question; the question again after 10 s
  // without a key (once), or on Up/Down ----
  const turn = flow.round?.turn ?? null;
  const lastKey = useRef(appNow());
  const sayPrompt = useCallback(() => {
    say(questionLine(turn?.question.promptClip));
  }, [turn?.question, say]);
  const spokenFor = useRef<RoundState['turn']>(null);
  useEffect(() => {
    if (flow.phase !== 'turn' || !turn) return;
    if (spokenFor.current !== turn && turn.firstTry) {
      spokenFor.current = turn;
      say(turnLine(kidById(turn.kidId)?.nameAudioUrl, turn.question.promptClip));
      lastKey.current = appNow();
    }
    focusDefault();
    let repeats = 0;
    const t = setInterval(() => {
      if (repeats >= 1 || appNow() - lastKey.current < REPROMPT_MS) return;
      repeats += 1;
      sayPrompt();
    }, 1000);
    return () => clearInterval(t);
    // kidById reads the live kids (a new name clip is used from the next turn).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flow.phase, turn, sayPrompt]);

  // ---- The phone (TASK-021): publish each turn; act on its voice answers ----
  const published = useRef<{ turnId: string; removed: number } | null>(null);
  /** The voice answer behind the card being judged, and the last judgement (TASK-023). */
  const voicePick = useRef<string | null>(null);
  const lastResult = useRef<VoiceResult | null>(null);
  const [voiceLimit, setVoiceLimit] = useState(false);
  useEffect(() => {
    if (flow.phase !== 'right' && flow.phase !== 'wrong') return;
    const answerId = voicePick.current;
    voicePick.current = null;
    if (!answerId) return;
    lastResult.current = { answerId, right: flow.phase === 'right' };
    publishResult(familyId, lastResult.current);
  }, [flow.phase, familyId]);
  useEffect(() => {
    if (flow.phase !== 'turn' || !turn || !flow.round) return;
    const turnId = turnIdOf(roundId.current, flow.round);
    if (published.current?.turnId !== turnId) {
      publishTurn(familyId, {
        turnId,
        kidId: turn.kidId,
        kidName: kidById(turn.kidId)?.name ?? '',
        title: questionTitle(turn.question),
        question: turn.question,
        removed: [...turn.removed],
        ...(lastResult.current ? { voiceResult: lastResult.current } : {}),
      });
      lastResult.current = null;
      published.current = { turnId, removed: turn.removed.length };
    } else if (published.current.removed !== turn.removed.length) {
      publishRemoved(familyId, [...turn.removed]);
      published.current = { turnId, removed: turn.removed.length };
    }
    // kidById reads the live kids.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flow.phase, turn, flow.round, familyId]);
  // The round is over (finale, stop, idle, Back, Time to go): no turn, no words left.
  useEffect(() => {
    if (flow.phase === 'finale' && published.current) {
      endLiveGame(familyId);
      published.current = null;
    }
  }, [flow.phase, familyId]);
  useEffect(
    () => () => {
      if (published.current) endLiveGame(familyId);
    },
    [familyId],
  );

  const handled = useRef<{ id: string | null; turnId: string | null; misses: number }>({
    id: null,
    turnId: null,
    misses: 0,
  });
  useEffect(() => {
    const answer = liveGame?.voiceAnswer;
    if (!answer || answer.id === handled.current.id) return;
    const turnId = flow.round ? turnIdOf(roundId.current, flow.round) : null;
    if (handled.current.turnId !== turnId) handled.current = { id: null, turnId, misses: 0 };
    const removed = turn?.removed ?? [];
    const act = voiceAction(answer, {
      turnId,
      phase: flow.phase,
      handledId: handled.current.id,
      misses: handled.current.misses,
      removed,
    });
    handled.current.id = answer.id;
    if (act.kind === 'ignore') return;
    lastKey.current = appNow();
    if (act.kind === 'limit') {
      setVoiceLimit(true);
      say([{ game: 'pick-remote' }]);
      const i = middleLive(turn?.question.options.length ?? 0, removed);
      if (i !== null) focusElement(document.querySelector<HTMLElement>(`[data-card="${i}"]`));
      return;
    }
    if (act.kind === 'pick') {
      voicePick.current = answer.id;
      focusElement(document.querySelector<HTMLElement>(`[data-card="${act.index}"]`));
      dispatch({ type: 'pick', index: act.index, now: appNow() });
      return;
    }
    handled.current.misses += 1;
    if (act.kind === 'again') say([{ game: 'say-again' }]);
    else {
      say([{ game: 'pick-remote' }]);
      const i = middleLive(turn?.question.options.length ?? 0, removed);
      if (i !== null) focusElement(document.querySelector<HTMLElement>(`[data-card="${i}"]`));
    }
    // Only when a new answer arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveGame?.voiceAnswer]);

  // ---- Keys: Up/Down replay the prompt; any key counts against idle ----
  const phaseRef = useRef(flow.phase);
  useEffect(() => {
    phaseRef.current = flow.phase;
  }, [flow.phase]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      lastKey.current = appNow();
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      // Parent mode (or Stop playing?) is open above the game: the D-pad is theirs.
      if (!screenOwnsKeys(scopeEl.current)) return;
      if (
        phaseRef.current !== 'turn' &&
        phaseRef.current !== 'right' &&
        phaseRef.current !== 'wrong'
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      if (phaseRef.current === 'turn') sayPrompt();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [sayPrompt]);

  // 3 minutes without a key press: back home.
  useEffect(() => {
    const t = setInterval(() => {
      if (appNow() - lastKey.current >= IDLE_MS) onExit();
    }, 5000);
    return () => clearInterval(t);
  }, [onExit]);

  // Each screen opens on its default target.
  useEffect(() => {
    if (flow.phase !== 'turn') focusDefault();
  }, [flow.phase, games]);

  const pick = (i: number) => {
    if (!acceptsPick(flow.phase)) return;
    lastKey.current = appNow();
    voicePick.current = null; // the remote answered
    dispatch({ type: 'pick', index: i, now: appNow() });
  };

  // ---------- screens ----------

  if (flow.phase === 'who' || !flow.round) {
    return (
      <FullScreen label="Who's playing?" scopeRef={scopeEl}>
        <div className="quest-who">
          <h1 className="screen-title">Who&rsquo;s playing?</h1>
          <div className="who-kids">
            {kids.slice(0, 4).map((k, i) => {
              const on = players.includes(k.id);
              return (
                <Focusable
                  key={k.id}
                  className={on ? 'who-kid on' : 'who-kid'}
                  style={kidVars(k.shade)}
                  aria-pressed={on}
                  onClick={() =>
                    setPlayers((ps) =>
                      on
                        ? ps.filter((id) => id !== k.id)
                        : kids.filter((x) => x.id === k.id || ps.includes(x.id)).map((x) => x.id),
                    )
                  }
                >
                  <Buddy
                    shape={k.buddy}
                    color={k.color}
                    index={i}
                    face={on ? 'joy' : 'sleepy'}
                    size={200}
                  />
                  <span className="who-name">{k.name}</span>
                  <span className="who-check" aria-hidden>
                    {on && <Icon name="check" size={40} stroke={3} />}
                  </span>
                </Focusable>
              );
            })}
          </div>
          <Focusable
            className="pill-btn ink"
            isDefault
            disabled={!games || players.length === 0}
            onClick={() => begin(players)}
          >
            <Icon name="rocket" size={58} />
            {games ? 'Play' : 'Getting ready…'}
          </Focusable>
        </div>
      </FullScreen>
    );
  }

  const round = flow.round;
  const playing = round.players.map((id) => kidById(id)).filter((k): k is KidView => !!k);

  if (flow.phase === 'finale') {
    return (
      <FullScreen label="Blast off!" tone="ink" scopeRef={scopeEl}>
        <div className="quest-finale">
          <div className="rocket-launch" aria-hidden>
            <Icon name="rocket" size={260} stroke={1.6} />
            <span className="rocket-flame" />
          </div>
          <h1 className="finale-title">Blast off!</h1>
          <p className="finale-sub">Great teamwork!</p>
          <div className="finale-kids">
            {playing.map((k, i) => (
              <Buddy
                key={k.id}
                shape={k.buddy}
                color={k.color}
                index={i}
                face="joy"
                size={150}
                tilt={i % 2 ? 5 : -5}
              />
            ))}
          </div>
          <div className="reveal-actions">
            <Focusable className="pill-btn card" isDefault onClick={onExit}>
              Done
            </Focusable>
            {(p.ignoreCap || p.roundsLeft > 0) && (
              <Focusable
                className="pill-btn card"
                onClick={() => {
                  dev.current = null;
                  begin(round.players);
                }}
              >
                <Icon name="rocket" size={52} />
                Play again
              </Focusable>
            )}
            {p.canWatch && (
              <Focusable className="pill-btn card" onClick={p.onWatch}>
                <Icon name="play" size={50} />
                Watch
              </Focusable>
            )}
          </div>
        </div>
      </FullScreen>
    );
  }

  const kid = kidById(turn?.kidId);
  const q = turn?.question;
  return (
    <FullScreen label="Team Quest" scopeRef={scopeEl}>
      <div
        className={`quest-turn kind-${q?.kind ?? 'none'}`}
        style={kid ? kidVars(kid.shade) : undefined}
        data-phase={flow.phase}
        // The browser test run reads the right card (vite dev only).
        data-answer={import.meta.env.DEV ? q?.answer : undefined}
        data-skill={import.meta.env.DEV ? q?.skill : undefined}
        data-level={import.meta.env.DEV ? q?.level : undefined}
      >
        <header className="quest-head">
          <div className="quest-who-now">
            {kid && (
              <Buddy
                shape={kid.buddy}
                color={kid.color}
                index={kids.indexOf(kid)}
                face="smile"
                size={124}
              />
            )}
            <span className="quest-name-box">
              <span className="quest-name">{kid?.name}</span>
              <span className="quest-your-turn">Your turn</span>
            </span>
          </div>
          <span className="quest-hints">
            <span className={voiceLimit ? 'voice-badge done' : 'voice-badge'}>
              <Icon name="mic" size={32} />
              {voiceLimit ? VOICE_LIMIT_TEXT : 'Answer on the phone or with the remote'}
            </span>
            <span className="hear-again" aria-hidden>
              <Icon name="updown" size={34} />
              <Icon name="speaker" size={36} />
              Hear it again
            </span>
          </span>
        </header>
        {q && (
          <>
            <h2 className="quest-title">{questionTitle(q)}</h2>
            {q.stem && <Stem q={q} />}
            <div className={`quest-cards n${q.options.length}`}>
              {q.options.map((o, i) => {
                const gone =
                  turn!.removed.includes(i) && !(flow.phase === 'wrong' && flow.picked === i);
                const live = !turn!.removed.includes(i);
                const firstLive = q.options.findIndex((_, j) => !turn!.removed.includes(j));
                const state =
                  flow.picked === i
                    ? flow.phase === 'right'
                      ? 'pop'
                      : flow.phase === 'wrong'
                        ? 'wobble'
                        : ''
                    : '';
                return (
                  <Focusable
                    key={`${round.steps.length}-${i}`}
                    className={['quest-card', state, gone && 'gone'].filter(Boolean).join(' ')}
                    data-card={i}
                    isDefault={live && i === firstLive}
                    disabled={!live && flow.phase !== 'wrong'}
                    onClick={() => pick(i)}
                    aria-label={optionLabel(o)}
                  >
                    <CardFace q={q} o={o} />
                  </Focusable>
                );
              })}
            </div>
          </>
        )}
        <GoalStrip round={round} kids={kids} />
      </div>
      {flow.phase === 'stopping' && (
        <div className="overlay" data-focus-scope="" role="dialog" aria-label="Stop playing?">
          <div className="menu quest-stop">
            <h2>Stop playing?</h2>
            <p className="muted menu-note">The rocket is waiting. You can play again later.</p>
            <div className="reveal-actions">
              <Focusable
                className="pill-btn ink"
                isDefault
                onClick={() => dispatch({ type: 'keep' })}
              >
                Keep playing
              </Focusable>
              <Focusable className="pill-btn card" onClick={() => dispatch({ type: 'stop' })}>
                Stop
              </Focusable>
            </div>
          </div>
        </div>
      )}
    </FullScreen>
  );
}

/** Words for screen readers and the test run. */
function optionLabel(o: GameOption): string {
  if (o.glyph !== undefined) return o.glyph;
  const i = o.item;
  if (!i) return '';
  const what = `${i.colour} ${i.shape}`;
  return o.count !== undefined ? `${o.count} × ${what}` : what;
}

/** Items in a card: big alone, smaller in groups. */
const ITEM_PX = 200;
const GROUP_PX = 74;

function CardFace({ q, o }: { q: Question; o: GameOption }) {
  if (o.glyph !== undefined) return <span className="quest-glyph">{o.glyph}</span>;
  if (!o.item) return null;
  if (o.count !== undefined)
    return (
      <GameGroup
        item={o.item}
        count={o.count}
        size={o.count > 5 ? 52 : GROUP_PX}
        dice={q.kind === 'pick-group'}
      />
    );
  return <GameThing item={o.item} size={q.kind === 'pattern' ? 170 : ITEM_PX} />;
}

function Stem({ q }: { q: Question }) {
  const s = q.stem!;
  if (s.sequence)
    return (
      <div className="quest-stem pattern-row">
        {s.sequence.map((item: GameItem, i: number) => (
          <GameThing key={i} item={item} size={110} />
        ))}
        <span className="pattern-slot" aria-hidden>
          ?
        </span>
      </div>
    );
  if (s.item && s.count !== undefined)
    return (
      <div className="quest-stem">
        <GameGroup
          item={s.item}
          count={s.count}
          size={s.count > 10 ? 64 : 92}
          rowsOf={s.rowsOf ?? 5}
        />
      </div>
    );
  return null;
}

/** The rocket on its pad and one fuel cell per step, in the colour of the kid who earned it. */
function GoalStrip({ round, kids }: { round: RoundState; kids: KidView[] }) {
  return (
    <div
      className="goal-strip"
      role="img"
      aria-label={`${round.steps.length} of ${round.totalSteps} fuel cells`}
    >
      <span className="goal-rocket" aria-hidden>
        <Icon name="rocket" size={44} />
      </span>
      <span className="goal-cells">
        {Array.from({ length: round.totalSteps }, (_, i) => {
          const by = kids.find((k) => k.id === round.steps[i]);
          return (
            <span
              key={i}
              className={by ? 'cell on' : 'cell'}
              style={by ? ({ '--cell': by.shade.base } as CSSProperties) : undefined}
              data-by={by?.id}
            />
          );
        })}
      </span>
      <span className="goal-star" aria-hidden>
        <Icon name="star" size={40} />
      </span>
    </div>
  );
}

export type { Flow };
