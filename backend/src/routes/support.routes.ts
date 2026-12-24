import { Router, Request, Response, NextFunction } from 'express';
import { createTicket, getMyTickets, replyToTicket } from '../controllers/support.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { ticketSchema, ticketReplySchema, idParams } from '../utils/validators';

const router = Router();

const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Support tickets require a logged-in user
router.use(authenticate);

router.get('/my', asyncHandler(getMyTickets));
router.post('/', validate(ticketSchema), asyncHandler(createTicket));
router.post('/:id/messages', validate(idParams, ['params']), validate(ticketReplySchema), asyncHandler(replyToTicket));

export default router;
