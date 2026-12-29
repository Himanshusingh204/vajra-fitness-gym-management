import { Router, Request, Response, NextFunction } from 'express';
import { listReviews, getMyReview, saveReview, deleteReview, replyToReview } from '../controllers/review.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { readLimiter, userWriteLimiter } from '../middlewares/rateLimit.middleware';
import { validate } from '../middlewares/validate.middleware';
import { reviewSchema, reviewReplySchema, reviewPageQuery, gymIdParams, idParams } from '../utils/validators';
import { requireFeature } from '../middlewares/subscription.middleware';

const router = Router();
router.use(readLimiter);

const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

router.get('/gym/:gymId', validate(gymIdParams, ['params']), validate(reviewPageQuery, ['query']), asyncHandler(listReviews));

router.use(authenticate);

router.get('/gym/:gymId/mine', validate(gymIdParams, ['params']), asyncHandler(getMyReview));
router.put('/gym/:gymId', authorize(['MEMBER']), userWriteLimiter, validate(gymIdParams, ['params']), validate(reviewSchema), asyncHandler(saveReview));
router.put('/:id/reply', authorize(['GYM_ADMIN']), requireFeature('reviews'), userWriteLimiter, validate(idParams, ['params']), validate(reviewReplySchema), asyncHandler(replyToReview));
router.delete('/:id', userWriteLimiter, validate(idParams, ['params']), asyncHandler(deleteReview));

export default router;
