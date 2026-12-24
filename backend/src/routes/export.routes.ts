import { Router, Request, Response, NextFunction } from 'express';
import * as reports from '../controllers/export.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { readLimiter } from '../middlewares/rateLimit.middleware';
import { validate } from '../middlewares/validate.middleware';
import { gymIdParams } from '../utils/validators';

const router = Router();
router.use(readLimiter);

const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

router.use(authenticate);

const owner = [authorize(['GYM_ADMIN', 'SUPER_ADMIN']), validate(gymIdParams, ['params'])];
router.get('/gym/:gymId/tally.xml', ...owner, asyncHandler(reports.exportTally));

const gymReports = {
  members: reports.exportMembers,
  memberships: reports.exportMemberships,
  payments: reports.exportFees,
  attendance: reports.exportAttendance,
  bookings: reports.exportBookings,
  enquiries: reports.exportEnquiries,
  expenses: reports.exportExpenses,
  payroll: reports.exportPayroll,
  sales: reports.exportSales,
  stock: reports.exportStock,
  equipment: reports.exportEquipment,
};
for (const [name, handler] of Object.entries(gymReports)) {
  router.get([`/gym/:gymId/${name}.csv`, `/gym/:gymId/${name}.pdf`], ...owner, asyncHandler(handler));
}

router.get(['/users.csv', '/users.pdf'], authorize(['SUPER_ADMIN']), asyncHandler(reports.exportUsers));
router.get(['/gyms.csv', '/gyms.pdf'], authorize(['SUPER_ADMIN']), asyncHandler(reports.exportGyms));

export default router;
