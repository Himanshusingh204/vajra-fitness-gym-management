import { Router, Request, Response, NextFunction } from 'express';
import { listReminders, createReminder, cancelReminder } from '../controllers/reminder.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { readLimiter, userWriteLimiter } from '../middlewares/rateLimit.middleware';
import { validate } from '../middlewares/validate.middleware';
import { reminderSchema, gymIdParams, idParams } from '../utils/validators';

const router = Router();
router.use(readLimiter);

const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

router.use(authenticate, authorize(['GYM_ADMIN']));

router.get('/gym/:gymId', validate(gymIdParams, ['params']), asyncHandler(listReminders));
router.post('/gym/:gymId', userWriteLimiter, validate(gymIdParams, ['params']), validate(reminderSchema), asyncHandler(createReminder));
router.delete('/:id', validate(idParams, ['params']), asyncHandler(cancelReminder));

export default router;
