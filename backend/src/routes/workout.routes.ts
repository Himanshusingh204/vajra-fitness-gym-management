import { Router, Request, Response, NextFunction } from 'express';
import { getWorkoutSlips, createWorkoutSlip, getGymWorkoutSlips, getWorkoutSlipPDF } from '../controllers/workout.controller';
import { assignDiet, deleteDiet, getGymDiets } from '../controllers/nutrition.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { readLimiter } from '../middlewares/rateLimit.middleware';
import { requireFeature } from '../middlewares/subscription.middleware';
import { validate } from '../middlewares/validate.middleware';
import { workoutSlipSchema, nutritionPlanSchema, idParams, gymIdParams, memberIdParams } from '../utils/validators';

const router = Router();
router.use(readLimiter);

const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// All workout routes require basic authentication
router.use(authenticate);

router.get('/member/:memberId', validate(memberIdParams, ['params']), asyncHandler(getWorkoutSlips));
router.post('/member/:memberId', requireFeature('workout-slips'), validate(memberIdParams, ['params']), validate(workoutSlipSchema), asyncHandler(createWorkoutSlip));

// Gym-level list (Gym Admin, Super Admin, or Trainer at that gym)
router.get('/gym/:gymId', authorize(['GYM_ADMIN', 'SUPER_ADMIN', 'TRAINER']), validate(gymIdParams, ['params']), asyncHandler(getGymWorkoutSlips));

// Download a workout slip as PDF
// Diet plans come with workout slips.
const coach = authorize(['GYM_ADMIN', 'SUPER_ADMIN', 'TRAINER']);
router.get('/diets/gym/:gymId', coach, validate(gymIdParams, ['params']), asyncHandler(getGymDiets));
router.post('/diets/member/:memberId', coach, requireFeature('workout-slips'), validate(memberIdParams, ['params']), validate(nutritionPlanSchema), asyncHandler(assignDiet));
router.delete('/diets/:id', coach, validate(idParams, ['params']), asyncHandler(deleteDiet));

router.get('/:id/pdf', validate(idParams, ['params']), asyncHandler(getWorkoutSlipPDF));

export default router;
