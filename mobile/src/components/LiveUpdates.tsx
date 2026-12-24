import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, getAccessToken } from '../api/session';
import { useConnection } from '../lib/connection';
import { connectLive } from '../lib/live';

/** Reloads what is on screen as soon as someone at the gym changes something. */
export function LiveUpdates() {
  const queryClient = useQueryClient();
  const { offline } = useConnection();
  useEffect(() => {
    if (offline) return;
    return connectLive({
      url: async () => (await api.request<{ url: string | null }>('GET', '/live', { copy: false })).url,
      token: async (fresh) => (fresh ? null : getAccessToken()) ?? api.refreshAccessToken(),
      onChange: () => void queryClient.invalidateQueries(),
    });
  }, [offline, queryClient]);
  return null;
}
