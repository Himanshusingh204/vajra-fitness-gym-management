import { Router, Request, Response, NextFunction } from 'express';
import {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  savePushToken,
  removePushToken,
} from '../controllers/notification.controller';
import { authenticateAccount } from '../middlewares/auth.middleware';
import { readLimiter } from '../middlewares/rateLimit.middleware';
import { validate } from '../middlewares/validate.middleware';
import { pushTokenSchema, removePushTokenSchema } from '../utils/validators';

const router = Router();
router.use(readLimiter);

const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

router.get('/', authenticateAccount, asyncHandler(getMyNotifications));
router.put('/read-all', authenticateAccount, asyncHandler(markAllNotificationsRead));
router.put('/:id/read', authenticateAccount, asyncHandler(markNotificationRead));
router.post('/push-token', authenticateAccount, validate(pushTokenSchema), asyncHandler(savePushToken));
router.delete('/push-token', authenticateAccount, validate(removePushTokenSchema), asyncHandler(removePushToken));
router.delete('/:id', authenticateAccount, asyncHandler(deleteNotification));

export default router;
