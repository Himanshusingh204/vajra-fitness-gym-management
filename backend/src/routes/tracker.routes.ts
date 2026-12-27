import { Router, Request, Response, NextFunction } from 'express';
import { getMyDays, saveMyDay } from '../controllers/tracker.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { readLimiter } from '../middlewares/rateLimit.middleware';
import { validate } from '../middlewares/validate.middleware';
import { dailyLogSchema, trackerQuery } from '../utils/validators';

const router = Router();

const wrap = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// A member's own days only: the user always comes from the token.
router.use(readLimiter, authenticate, authorize(['MEMBER']));

router.get('/', validate(trackerQuery, ['query']), wrap(getMyDays));
router.put('/', validate(dailyLogSchema), wrap(saveMyDay));

export default router;
