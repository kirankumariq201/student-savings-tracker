import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from './supabase.js';
import { useStore } from './useStore.js';

export function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const hydrate = useStore(s => s.hydrate);
  const hydratedFor = useRef(null);

  useEffect(() => {
    let active = true;
    let authEventReceived = false;
    let hydrateTimer = null;

    const applyUser = (nextUser) => {
      if (!active) return;
      const next = nextUser ?? null;
      setUser(next);

      if (next && hydratedFor.current !== next.id) {
        hydratedFor.current = next.id;
        // Run after the auth callback returns so data hydration cannot contend
        // with Supabase's internal auth lock while it restores the session.
        hydrateTimer = window.setTimeout(() => {
          if (active) hydrate();
        }, 0);
      } else if (!next) {
        if (hydrateTimer !== null) window.clearTimeout(hydrateTimer);
        hydrateTimer = null;
        hydratedFor.current = null;
      }
      setLoading(false);
    };

    // Subscribe first: this prevents a late getSession() result from
    // overwriting a newer sign-in/sign-out event.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        authEventReceived = true;
        applyUser(session?.user);
      }
    );

    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (!active || authEventReceived) return;
      if (error) throw error;
      applyUser(session?.user);
    }).catch((error) => {
      console.error('Unable to restore authentication session', error);
      if (active && !authEventReceived) {
        setUser(null);
        setLoading(false);
      }
    });

    return () => {
      active = false;
      if (hydrateTimer !== null) window.clearTimeout(hydrateTimer);
      subscription.unsubscribe();
    };
  }, [hydrate]);

  const signInWithGoogle = useCallback(() =>
    supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    }), []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    window.location.reload();
  }, []);

  return { user, loading, signInWithGoogle, signOut };
}
