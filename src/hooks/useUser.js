// Who is signed in, according to the shared auth service. Sign-in itself happens on that service
// (Google or email code); it sets a session cookie for the parent domain, which `/me` reads.

import { useEffect, useState } from 'react';

// Where the auth service lives. Empty means "no sign-in" and the sign-in UI stays hidden.
export const AUTH_URL = (import.meta.env.VITE_AUTH_URL || '').replace(/\/$/, '');

// Where to send someone to sign in; the auth service brings them back to this page afterwards.
export const signInUrl = () => `${AUTH_URL}/login?return_to=${encodeURIComponent(window.location.href)}`;

// -> { loaded, user }   user is { sub, name, email, picture } or null
export function useUser() {
  const [state, setState] = useState({ loaded: false, user: null });

  useEffect(() => {
    if (!AUTH_URL) return;
    let cancelled = false;
    fetch(AUTH_URL + '/me', { credentials: 'include' })
      .then(r => (r.ok ? r.json() : null))
      .then(data => !cancelled && setState({ loaded: true, user: data ? data.user : null }))
      .catch(() => !cancelled && setState({ loaded: true, user: null }));
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
