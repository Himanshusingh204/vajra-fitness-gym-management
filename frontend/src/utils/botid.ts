import { initBotId } from 'botid/client/core';

// Opt-in: set VITE_BOTID=1 on Vercel once BotID is enabled for the project.
// Keep this list in step with the bot guard in backend/src/app.ts.
export function setupBotId() {
  if (import.meta.env.VITE_BOTID !== '1') return;
  initBotId({
    protect: [
      '/api/auth/login',
      '/api/auth/register/vendor',
      '/api/auth/register/member',
      '/api/auth/register/trainer',
      '/api/auth/forgot-password',
      '/api/orders',
    ].map((path) => ({ path, method: 'POST' })),
  });
}
