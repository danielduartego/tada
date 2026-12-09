import { useState } from 'react';
import { GoogleAuthProvider, signInWithPopup, signInWithRedirect } from 'firebase/auth';
import { TAGLINE } from '@tada/shared';
import { auth } from '../lib/firebase';
import { Wordmark } from '../ui/brand';

const codeOf = (e: unknown) => (e as { code?: string }).code;

function message(e: unknown): string {
  if (codeOf(e) === 'auth/unauthorized-domain') {
    return `Sign-in isn't enabled for ${location.hostname} yet (Firebase Auth → Settings → Authorized domains).`;
  }
  return "Couldn't sign in. Try again.";
}

export function SignIn() {
  const [error, setError] = useState<string | null>(null);

  const signIn = async () => {
    setError(null);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (e) {
      const code = codeOf(e);
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      if (code !== 'auth/popup-blocked') return setError(message(e));
      try {
        await signInWithRedirect(auth, provider);
      } catch (e2) {
        setError(message(e2));
      }
    }
  };

  return (
    <main className="welcome">
      <Wordmark size={76} />
      <p className="tagline">{TAGLINE}</p>
      <p className="welcome-lead">Sign in to set up your family's TV.</p>
      <button type="button" className="btn primary" onClick={() => void signIn()}>
        Sign in with Google
      </button>
      {error && (
        <p className="error" style={{ marginTop: 12 }}>
          {error}
        </p>
      )}
      <HorizonSun />
    </main>
  );
}

/** The big sun rising over the horizon (AdminSignIn.dc.html). */
function HorizonSun() {
  return (
    <div className="horizon-sun" aria-hidden>
      <svg viewBox="0 0 334 146" width="334" height="146">
        <path d="M24 146a143 143 0 0 1 286 0z" fill="#FFB627" />
        <circle cx="126" cy="74" r="12" fill="#1B2140" />
        <circle cx="208" cy="74" r="12" fill="#1B2140" />
        <path
          d="M142 106q25 18 50 0"
          stroke="#1B2140"
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    </div>
  );
}
