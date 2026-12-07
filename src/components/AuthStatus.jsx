// Top-right corner: "Sign in", or the user's name and a sign-out button.
// Both just talk to the shared auth service, which does the real work.
// `auth` is { loaded, user } from useUser (App owns it so progress syncing can use it too).
// The Scoreboard button is here too, for everyone; it opens the panel App renders (`onOpenScoreboard`).

import { AUTH_URL, signInUrl } from '../hooks/useUser.js';
import { API_URL } from '../lib/api.js';

export default function AuthStatus({ auth: { loaded, user }, onOpenScoreboard }) {
  const here = window.location.href; // where the auth service should send people back to

  return (
    <div id="auth" className="auth">
      {API_URL && (
        <button type="button" id="scoreboardBtn" className="ghost" onClick={onOpenScoreboard}>
          Scoreboard
        </button>
      )}
      {AUTH_URL && loaded && !user && (
        <a
          id="signin"
          className="btn ghost"
          href={signInUrl()}
        >
          Sign in
        </a>
      )}
      {user && (
        <>
          <span id="who" className="who">{user.name}</span>
          {/* A plain form post, so no cross-site fetch (and no CORS) is needed to sign out. */}
          <form id="signoutForm" method="POST" action={`${AUTH_URL}/logout`}>
            <input type="hidden" name="return_to" id="signoutReturn" value={here} readOnly />
            <button className="ghost" type="submit">Sign out</button>
          </form>
        </>
      )}
    </div>
  );
}
