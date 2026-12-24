import { Router, Request, Response, NextFunction } from 'express';
import {
  getStaff,
  addStaff,
  deleteStaff,
  updateStaff,
  getTrainerApplications,
  approveTrainerApplication,
  rejectTrainerApplication,
} from '../controllers/staff.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { readLimiter } from '../middlewares/rateLimit.middleware';
import { validate } from '../middlewares/validate.middleware';
import { staffAddSchema, staffUpdateSchema, gymIdParams, idParams, trainerApplicationsQuery, trainerRejectSchema } from '../utils/validators';

const router = Router();
router.use(readLimiter);

const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// All these routes require GYM_ADMIN role
router.use(authenticate, authorize(['GYM_ADMIN']));

router.get('/gym/:gymId', validate(gymIdParams, ['params']), asyncHandler(getStaff));
router.post('/gym/:gymId', validate(gymIdParams, ['params']), validate(staffAddSchema), asyncHandler(addStaff));
router.get(
  '/gym/:gymId/trainer-applications',
  validate(gymIdParams, ['params']),
  validate(trainerApplicationsQuery, ['query']),
  asyncHandler(getTrainerApplications),
);
router.put('/trainer-applications/:id/approve', validate(idParams, ['params']), asyncHandler(approveTrainerApplication));
router.put('/trainer-applications/:id/reject', validate(idParams, ['params']), validate(trainerRejectSchema), asyncHandler(rejectTrainerApplication));
router.put('/:id', validate(idParams, ['params']), validate(staffUpdateSchema), asyncHandler(updateStaff));
router.delete('/:id', validate(idParams, ['params']), asyncHandler(deleteStaff));

export default router;
