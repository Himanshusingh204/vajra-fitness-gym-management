import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './index.css';
import App from './App.tsx';
import { useAuthStore } from './store/useAuthStore';
import { reportWebVitals } from './utils/reportWebVitals';
import { setupBotId } from './utils/botid';
import { listenForInstallPrompt } from './hooks/useInstallPrompt';

// Restore persisted theme before first paint
const stored = localStorage.getItem('vf-theme');
if (stored) {
  try {
    const { state } = JSON.parse(stored);
    if (state?.theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      document.documentElement.classList.add('dark');
    }
  } catch {
    // ignore parse errors
  }
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
});

setupBotId();
listenForInstallPrompt();
// Fonts load as a print sheet so they never hold up the first paint; switch them on here.
document.querySelector<HTMLLinkElement>('link[rel="stylesheet"][media="print"]')?.setAttribute('media', 'all');

// Restore an existing httpOnly refresh-token session on startup (no token is
// persisted in localStorage, so a refresh cookie is the only thing that can
// restore a session). Fire-and-forget: bootstrapped flips true after the call.
// Inside the admin's site check (a hidden frame) the page shows as a visitor sees it.
if (window.self === window.top) useAuthStore.getState().bootstrap();
else useAuthStore.setState({ bootstrapped: true });

// Collect Core Web Vitals after the page settles (opt-in via env var).
window.addEventListener('load', () => {
  window.setTimeout(() => reportWebVitals(), 0);
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>
);
