import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { gymIdParams, idParams, payslipCreateSchema, payslipStatusSchema } from '../utils/validators';
import { getPayslips, createPayslip, updatePayslipStatus, deletePayslip, getPayslipSummary, getMyPayslips, getPayslipPDF } from '../controllers/payslip.controller';

// =====================================================================
// PAYSLIP ROUTES (Payroll for staff & trainers)
// - Gym scoped: GYM_ADMIN (super admins pass through the controller).
// - Self-scoped: STAFF / TRAINER / MEMBER view only their own payslips.
// =====================================================================

const router = Router();

router.use(authenticate);

router.get('/gym/:gymId', authorize(['GYM_ADMIN', 'SUPER_ADMIN']), validate(gymIdParams, ['params']), getPayslips);
router.get('/gym/:gymId/summary', authorize(['GYM_ADMIN', 'SUPER_ADMIN']), validate(gymIdParams, ['params']), getPayslipSummary);
router.post('/gym/:gymId', authorize(['GYM_ADMIN', 'SUPER_ADMIN']), validate(gymIdParams, ['params']), validate(payslipCreateSchema), createPayslip);
router.put('/:id', authorize(['GYM_ADMIN', 'SUPER_ADMIN']), validate(idParams, ['params']), validate(payslipStatusSchema), updatePayslipStatus);
router.delete('/:id', authorize(['GYM_ADMIN', 'SUPER_ADMIN']), validate(idParams, ['params']), deletePayslip);
router.get('/my', getMyPayslips);
router.get('/:id/pdf', validate(idParams, ['params']), getPayslipPDF);

export default router;
