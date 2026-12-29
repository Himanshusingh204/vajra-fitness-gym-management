import { Router, Request, Response, NextFunction } from 'express';
import { revenueReport, gymStats, gymAnalytics, trainerPerformance } from '../controllers/reports.controller';
import { businessSummary } from '../controllers/business.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { requireFeature } from '../middlewares/subscription.middleware';
import { validate } from '../middlewares/validate.middleware';
import { z } from 'zod';
import { gymIdParams } from '../utils/validators';

const router = Router();

const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

router.get('/gym/:gymId/stats', authenticate, authorize(['GYM_ADMIN', 'SUPER_ADMIN']), validate(gymIdParams, ['params']), asyncHandler(gymStats));
const businessQuery = z.object({ monthsBack: z.coerce.number().int().min(0).max(60).optional() });
router.get('/gym/:gymId/business', authenticate, authorize(['GYM_ADMIN', 'SUPER_ADMIN']), requireFeature('profit-loss'), validate(gymIdParams, ['params']), validate(businessQuery, ['query']), asyncHandler(businessSummary));
router.get('/gym/:gymId/analytics', authenticate, authorize(['GYM_ADMIN', 'SUPER_ADMIN']), requireFeature('advanced-reports'), validate(gymIdParams, ['params']), asyncHandler(gymAnalytics));
router.get('/gym/:gymId/revenue', authenticate, authorize(['GYM_ADMIN', 'SUPER_ADMIN']), validate(gymIdParams, ['params']), asyncHandler(revenueReport));
router.get('/gym/:gymId/trainers', authenticate, authorize(['GYM_ADMIN', 'SUPER_ADMIN']), requireFeature('advanced-reports'), validate(gymIdParams, ['params']), asyncHandler(trainerPerformance));

export default router;
