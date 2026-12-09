import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase.js';
import { useStore } from '../store/useStore.js';

export function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const hydrate = useStore(s => s.hydrate);
  const hydratedFor = useRef(null);   // supabase re-fires SIGNED_IN on tab focus; load once per user

  useEffect(() => {
    const sync = (u) => {
      setUser(u ?? null);
      if (u && hydratedFor.current !== u.id) { hydratedFor.current = u.id; hydrate(); }
      if (!u) hydratedFor.current = null;
    };
    supabase.auth.getSession().then(({ data: { session } }) => {
      sync(session?.user);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => sync(session?.user)
    );
    return () => subscription.unsubscribe();
  }, [hydrate]);

  const signInWithGoogle = useCallback(() =>
    supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    }), []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    window.location.reload();         // clears in-memory store
  }, []);

  return { user, loading, signInWithGoogle, signOut };
}
