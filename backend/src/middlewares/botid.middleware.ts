import type { NextFunction, Request, Response } from 'express';
import { checkBotId } from 'botid/server';
import { logger } from '../utils/logger';

// BOTID_MODE: off (default) | log | enforce. Only does anything on Vercel,
// BotID has no verdict source on Render or locally.
const mode = () => (process.env.VERCEL ? process.env.BOTID_MODE : 'off');

export async function botGuard(req: Request, res: Response, next: NextFunction) {
  const current = mode();
  if (current !== 'log' && current !== 'enforce') return next();

  try {
    const verdict = await checkBotId();
    // Verified good bots (search crawlers etc.) are not blocked.
    if (verdict.isBot && !('isVerifiedBot' in verdict && verdict.isVerifiedBot)) {
      logger.warn(`BotID flagged ${req.method} ${req.originalUrl} (${current})`);
      if (current === 'enforce') {
        return res.status(403).json({ error: 'Request blocked. Please try again from a regular browser.' });
      }
    }
  } catch (err) {
    // Fail open: a BotID outage must not lock real users out of login.
    logger.error(`BotID check failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  next();
}
