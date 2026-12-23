import { Router, Request, Response, NextFunction } from 'express';
import { listSavedGyms, saveGym, unsaveGym } from '../controllers/savedGym.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { readLimiter, userWriteLimiter } from '../middlewares/rateLimit.middleware';
import { validate } from '../middlewares/validate.middleware';
import { gymIdParams } from '../utils/validators';

const router = Router();
router.use(readLimiter, authenticate);

const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

router.get('/', asyncHandler(listSavedGyms));
router.put('/:gymId', userWriteLimiter, validate(gymIdParams, ['params']), asyncHandler(saveGym));
router.delete('/:gymId', userWriteLimiter, validate(gymIdParams, ['params']), asyncHandler(unsaveGym));

export default router;
