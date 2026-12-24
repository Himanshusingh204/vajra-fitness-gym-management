import { Router, Request, Response, NextFunction } from 'express';
import { listTrainers, createBooking, getMyBookings, getTrainerBookings, getGymBookings, updateBookingStatus, getAvailableSlots, rescheduleBooking, getMyAvailability, setMyAvailability } from '../controllers/booking.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { requireFeature } from '../middlewares/subscription.middleware';
import { validate } from '../middlewares/validate.middleware';
import { publicWriteLimiter, readLimiter, userWriteLimiter } from '../middlewares/rateLimit.middleware';
import { createBookingSchema, updateBookingSchema, rescheduleBookingSchema, slotsQuery, availabilitySchema, idParams, gymIdParams, dateRangeQuery, statusQuery, z } from '../utils/validators';

const router = Router();
router.use(readLimiter);

const wrap = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Public: list trainers to book (gymId query param required)
router.get('/trainers', validate(z.object({ gymId: z.string().uuid('A valid gym id is required') }), ['query']), wrap(listTrainers));

// Member routes
router.post('/', authenticate, authorize(['MEMBER']), requireFeature('pt-bookings'), publicWriteLimiter, validate(createBookingSchema), wrap(createBooking));
router.get('/my', authenticate, authorize(['MEMBER']), wrap(getMyBookings));
router.get('/slots', authenticate, authorize(['MEMBER']), validate(slotsQuery, ['query']), wrap(getAvailableSlots));
router.patch('/:id/reschedule', authenticate, authorize(['MEMBER']), userWriteLimiter, validate(idParams, ['params']), validate(rescheduleBookingSchema), wrap(rescheduleBooking));
router.patch('/:id', authenticate, userWriteLimiter, validate(idParams, ['params']), validate(updateBookingSchema), wrap(updateBookingStatus));

// Trainer routes
router.get('/trainer/my', authenticate, authorize(['TRAINER']), validate(dateRangeQuery, ['query']), validate(statusQuery, ['query']), wrap(getTrainerBookings));

router.get('/availability', authenticate, authorize(['TRAINER']), wrap(getMyAvailability));
router.put('/availability', authenticate, authorize(['TRAINER']), userWriteLimiter, validate(availabilitySchema), wrap(setMyAvailability));

// Gym Admin routes
router.get('/gym/:gymId', authenticate, authorize(['GYM_ADMIN', 'SUPER_ADMIN']), validate(gymIdParams, ['params']), validate(dateRangeQuery, ['query']), validate(statusQuery, ['query']), wrap(getGymBookings));

export default router;