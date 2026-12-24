import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import api, { refreshAccessToken } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { connectLive } from '../utils/live';

/** For the few parts that load without react-query. */
export const LIVE_EVENT = 'kavach:changed';

/** Reloads what is on screen as soon as someone at the gym changes something. */
export function useLiveUpdates() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  useEffect(() => {
    if (!userId) return;
    return connectLive({
      url: async () => (await api.get<{ url: string | null }>('/live')).data.url,
      token: async (fresh) => (fresh ? refreshAccessToken() : useAuthStore.getState().token),
      onChange: () => {
        void queryClient.invalidateQueries();
        window.dispatchEvent(new Event(LIVE_EVENT));
      },
    });
  }, [userId, queryClient]);
}
