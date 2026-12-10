import { useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useFamilyDevices, type FamilyData } from '../lib/live';
import { routeHash, type Route } from '../lib/routes';
import { signOutOrSay } from '../lib/signOut';
import { cartoonsSummary, kidsSummary, scheduleSummary, tvsSummary } from '../lib/summaries';
import { Icon } from '../ui/Icon';
import { Head } from '../ui/parts';

/** Settings (AdminSettings.dc.html): the five setup pages, each with a summary, and the account. */
export function Settings({
  familyId,
  family,
  kids,
  videos,
  email,
}: FamilyData & { email: string | null }) {
  const devices = useFamilyDevices(familyId);
  const [signOutNote, setSignOutNote] = useState<string | null>(null);
  const rows: { route: Route; icon: string; title: string; sub: string }[] = [
    {
      route: { page: 'kids' },
      icon: 'people',
      title: 'Kids',
      sub: kidsSummary(kids.map((k) => k.name)),
    },
    {
      route: { page: 'schedule' },
      icon: 'clock',
      title: 'Schedule',
      sub: scheduleSummary(family.settings),
    },
    {
      route: { page: 'cartoons' },
      icon: 'play',
      title: 'Cartoons and games',
      sub: cartoonsSummary(family.settings.cartoonMinutes, videos.length),
    },
    {
      route: { page: 'family' },
      icon: 'pin',
      title: 'Family and location',
      sub: family.location?.label ?? 'Location not set',
    },
    { route: { page: 'tvs' }, icon: 'tv', title: 'TVs', sub: tvsSummary(devices?.length) },
  ];

  return (
    <>
      <Head title="Settings" lead={family.name} />
      <div className="body">
        <nav className="card menu" aria-label="Settings">
          {rows.map((r, i) => (
            <div key={r.title}>
              {i > 0 && <div className="menu-sep" />}
              <a className="menu-row" href={routeHash(r.route)}>
                <span className="well">
                  <Icon name={r.icon} size={26} />
                </span>
                <span className="grow">
                  <span className="title">{r.title}</span>
                  <span className="sub">{r.sub}</span>
                </span>
                <span className="chev">
                  <Icon name="next" size={22} />
                </span>
              </a>
            </div>
          ))}
        </nav>
        <section className="card">
          <span className="grow">
            <span className="title">Signed in with Google</span>
            {email && <span className="sub">{email}</span>}
            {signOutNote && (
              <span className="sub" role="alert">
                {signOutNote}
              </span>
            )}
          </span>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setSignOutNote(null);
              void signOutOrSay(() => signOut(auth), setSignOutNote);
            }}
          >
            Sign out
          </button>
        </section>
      </div>
    </>
  );
}
