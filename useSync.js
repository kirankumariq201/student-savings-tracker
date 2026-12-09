/** Re-loads data from Supabase when the browser comes back online. */
import { useEffect } from 'react';
import { useStore } from '../store/useStore.js';

export function useSync() {
  const hydrate = useStore(s => s.hydrate);
  useEffect(() => {
    window.addEventListener('online', hydrate);
    return () => window.removeEventListener('online', hydrate);
  }, [hydrate]);
}
