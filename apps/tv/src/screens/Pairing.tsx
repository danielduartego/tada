import { useEffect, useRef, useState } from 'react';
import {
  PAIRING_CODE_TTL_MS,
  type CreatePairingCodeResponse,
  type DeviceCredentials,
} from '@tada/shared';
import { ADMIN_HOST } from '../lib/firebase';
import { mmss, spacedCode } from '../lib/home';
import { appNow } from '../lib/clock';
import { useNow } from '../lib/live';
import { createPairingCode, tvSession } from '../lib/session';
import { Wordmark } from '../ui/brand';

const POLL_MS = 3000;
const RETRY_MS = 5000;
/** Refresh a little before the server's expiry. */
const MARGIN_MS = 5000;

interface Props {
  creds: DeviceCredentials;
  onLinked: (token: string, familyId: string) => void;
}

/** First launch: show a code, poll tvSession every 3 s, get a new code when it expires. */
export function Pairing({ creds, onLinked }: Props) {
  const [code, setCode] = useState<CreatePairingCodeResponse | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const now = useNow(1000);
  const linked = useRef(onLinked);
  useEffect(() => {
    linked.current = onLinked;
  }, [onLinked]);

  // Fetch a code now, and again whenever the current one runs out.
  const expired = code !== null && now >= code.expiresAt;
  useEffect(() => {
    if (code && !expired) return;
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const fetchCode = () =>
      createPairingCode(creds)
        .then((c) => {
          if (cancelled) return;
          // Count down on the TV's own clock: Fire TV clocks can be off from the server's.
          setCode({ ...c, expiresAt: appNow() + PAIRING_CODE_TTL_MS - MARGIN_MS });
          setProblem(null);
        })
        .catch(() => {
          if (cancelled) return;
          setProblem("Can't reach tada. Check the TV's internet connection.");
          retry = setTimeout(fetchCode, RETRY_MS);
        });
    void fetchCode();
    return () => {
      cancelled = true;
      clearTimeout(retry);
    };
  }, [creds, code, expired]);

  // Has a parent claimed the code yet?
  useEffect(() => {
    let busy = false;
    let done = false;
    const t = setInterval(() => {
      if (busy || done) return;
      busy = true;
      tvSession(creds)
        .then((r) => {
          if (r.status === 'linked' && !done) {
            done = true;
            linked.current(r.token, r.familyId);
          }
        })
        .catch(() => {})
        .finally(() => {
          busy = false;
        });
    }, POLL_MS);
    return () => clearInterval(t);
  }, [creds]);

  return (
    <div className="stage pairing">
      <Wordmark size={120} />
      <p className="tagline">Ready, set, ta-da.</p>
      <div className="pair-card">
        <p className="lead">
          On your phone, go to <strong>{ADMIN_HOST}</strong> and enter this code
        </p>
        <div className="code" aria-live="polite">
          {code && !expired ? spacedCode(code.code) : '··· ···'}
        </div>
        <p className="muted">
          {code && !expired ? `New code in ${mmss(code.expiresAt - now)}` : 'Getting a code…'}
        </p>
      </div>
      {problem && <p className="problem">{problem}</p>}
    </div>
  );
}
