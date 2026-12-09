import { useCallback, useEffect, useRef, useState } from 'react';
import type { DeviceCredentials } from '@tada/shared';
import { deviceCredentials } from './lib/device';
import { signInTv, signOutTv, storedSession, tvSession, unlinkDevice } from './lib/session';
import { loadSoundSetting, unlockAudio } from './lib/sound';
import { useOkKey } from './nav/useOkKey';
import { useSpatialNav } from './nav/useSpatialNav';
import { onRemoteBack } from './platform';
import { Home, type FullScreenKind } from './screens/Home';
import { Pairing } from './screens/Pairing';
import { Wordmark } from './ui/brand';

type Phase =
  | { kind: 'starting' }
  | { kind: 'offline' }
  | { kind: 'pairing' }
  | { kind: 'home'; familyId: string };

const RETRY_MS = 5000;

/**
 * starting → (stored session or tvSession) → home, or → pairing → home.
 * Unlinking (from admin or Parent mode) signs out and goes back to starting.
 */
export function App() {
  const [creds, setCreds] = useState<DeviceCredentials | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'starting' });
  const [menu, setMenu] = useState(false);
  /** Cartoon time or Time to go over home. */
  const [screen, setScreen] = useState<FullScreenKind | null>(null);

  useEffect(() => {
    void deviceCredentials().then(setCreds);
    void loadSoundSetting();
    // The WebView may keep audio suspended until a key press: start it on every key.
    const wake = () => unlockAudio();
    document.addEventListener('keydown', wake, true);
    return () => document.removeEventListener('keydown', wake, true);
  }, []);

  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Once per home session, however many listeners notice it.
  const unlinked = useCallback(() => {
    if (phaseRef.current.kind !== 'home') return;
    phaseRef.current = { kind: 'starting' };
    setMenu(false);
    setScreen(null);
    void signOutTv().finally(() => setPhase({ kind: 'starting' }));
  }, []);

  // Resolve who we are on every (re)entry to `starting`. Keyed on the phase object, not
  // its kind, so a second `starting` restarts the resolver instead of being lost.
  useEffect(() => {
    if (!creds || phase.kind !== 'starting') return;
    let cancelled = false;

    const resolve = async () => {
      const stored = await storedSession(creds.deviceId);
      if (cancelled) return;
      if (stored) {
        // Skip pairing; tvSession in the background bumps lastSeenAt and notices an unlink.
        setPhase({ kind: 'home', familyId: stored });
        tvSession(creds)
          .then(async (r) => {
            if (r.status === 'pending') unlinked();
            else if (r.familyId !== stored && phaseRef.current.kind === 'home') {
              await signInTv(r.token);
              setPhase({ kind: 'home', familyId: r.familyId });
            }
          })
          .catch(() => {});
        return;
      }
      const r = await tvSession(creds);
      if (cancelled) return;
      if (r.status === 'linked') {
        await signInTv(r.token);
        if (!cancelled) setPhase({ kind: 'home', familyId: r.familyId });
      } else {
        setPhase({ kind: 'pairing' });
      }
    };

    resolve().catch(() => {
      if (!cancelled) setPhase({ kind: 'offline' });
    });
    return () => {
      cancelled = true;
    };
  }, [creds, phase, unlinked]);

  // Offline: try again in a few seconds.
  useEffect(() => {
    if (phase.kind !== 'offline') return;
    const t = setTimeout(() => setPhase({ kind: 'starting' }), RETRY_MS);
    return () => clearTimeout(t);
  }, [phase]);

  const linked = useCallback(async (token: string, familyId: string) => {
    await signInTv(token);
    setPhase({ kind: 'home', familyId });
  }, []);

  const unpair = useCallback(async () => {
    await unlinkDevice({});
    unlinked();
  }, [unlinked]);

  // Back closes the Parent mode menu, then a full screen; otherwise it isn't handled (the
  // app exits on Fire TV).
  const openRef = useRef({ menu, screen });
  useEffect(() => {
    openRef.current = { menu, screen };
  }, [menu, screen]);
  const menuBack = useRef<(() => boolean) | null>(null);
  const registerMenuBack = useCallback((h: (() => boolean) | null) => {
    menuBack.current = h;
  }, []);
  // A full screen may handle Back itself first (Team Quest asks "Stop playing?").
  const screenBack = useRef<(() => boolean) | null>(null);
  const registerScreenBack = useCallback((h: (() => boolean) | null) => {
    screenBack.current = h;
  }, []);
  const back = useCallback(() => {
    if (openRef.current.menu) {
      if (!menuBack.current?.()) setMenu(false);
    } else if (openRef.current.screen) {
      if (!screenBack.current?.()) setScreen(null);
    } else return false;
    return true;
  }, []);

  useSpatialNav({ onBack: back });
  useEffect(() => onRemoteBack(back), [back]);

  const atHome = phase.kind === 'home';
  const openMenu = useCallback(() => setMenu(true), []);
  const closeMenu = useCallback(() => setMenu(false), []);
  useOkKey(openMenu, atHome && !menu);

  if (!creds || phase.kind === 'starting') return <Splash text="Starting…" />;
  if (phase.kind === 'offline') return <Splash text="Can't reach tada. Retrying…" />;
  if (phase.kind === 'pairing') return <Pairing creds={creds} onLinked={linked} />;

  return (
    <>
      <Home
        familyId={phase.familyId}
        deviceId={creds.deviceId}
        onUnlinked={unlinked}
        screen={screen}
        onScreen={setScreen}
        menu={menu}
        onCloseMenu={closeMenu}
        onUnpair={unpair}
        registerMenuBack={registerMenuBack}
        registerScreenBack={registerScreenBack}
      />
    </>
  );
}

function Splash({ text }: { text: string }) {
  return (
    <div className="stage pairing">
      <Wordmark size={120} />
      <p className="muted splash-text">{text}</p>
    </div>
  );
}
