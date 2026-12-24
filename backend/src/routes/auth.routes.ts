import { Router, Request, Response, NextFunction } from 'express';
import {
  registerVendor,
  registerMember,
  registerTrainer,
  acceptInvite,
  login,
  logout,
  refresh,
  changePassword,
  deleteAccount,
  me,
  activateAccount,
  forgotPassword,
  resetPassword,
  getProfile,
  updateProfile,
  requestEmailChange,
} from '../controllers/auth.controller';
import { verifyEmail, resendVerification, twoFactorStatus, setupTwoFactor, enableTwoFactor, disableTwoFactor } from '../controllers/security.controller';
import { authenticateAccount, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { authLimiter, loginLimiter, logoutLimiter } from '../middlewares/rateLimit.middleware';
import {
  registerVendorSchema,
  registerMemberSchema,
  registerTrainerSchema,
  acceptInviteSchema,
  loginSchema,
  changePasswordSchema,
  deleteAccountSchema,
  activateAccountSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
  emailChangeSchema,
  verifyEmailSchema,
  twoFactorSetupSchema,
  twoFactorCodeSchema,
  twoFactorDisableSchema,
} from '../utils/validators';

const router = Router();

// Wrap async route handlers to catch errors
const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

router.post('/register/vendor', authLimiter, validate(registerVendorSchema), asyncHandler(registerVendor));
router.post('/register/member', authLimiter, validate(registerMemberSchema), asyncHandler(registerMember));
router.post('/register/trainer', authLimiter, validate(registerTrainerSchema), asyncHandler(registerTrainer));
router.post('/accept-invite', authLimiter, validate(acceptInviteSchema), asyncHandler(acceptInvite));
router.post('/login', loginLimiter, validate(loginSchema), asyncHandler(login));
router.post('/logout', logoutLimiter, asyncHandler(logout));
router.post('/refresh', authLimiter, asyncHandler(refresh));
// authenticateAccount lets a trainer whose application is still pending (or
// was rejected) reach their own account, and nothing else.
router.put('/password', authenticateAccount, validate(changePasswordSchema), asyncHandler(changePassword));
router.post('/delete-account', loginLimiter, authenticateAccount, validate(deleteAccountSchema), asyncHandler(deleteAccount));
router.get('/me', authenticateAccount, asyncHandler(me));
router.get('/profile', authenticateAccount, asyncHandler(getProfile));
router.put('/profile', authenticateAccount, validate(updateProfileSchema), asyncHandler(updateProfile));
router.post('/email-change', loginLimiter, authenticateAccount, validate(emailChangeSchema), asyncHandler(requestEmailChange));
router.post('/activate', authLimiter, validate(activateAccountSchema), asyncHandler(activateAccount));
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), asyncHandler(forgotPassword));
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), asyncHandler(resetPassword));
router.post('/verify-email', authLimiter, validate(verifyEmailSchema), asyncHandler(verifyEmail));
router.post('/verify-email/send', authLimiter, authenticateAccount, asyncHandler(resendVerification));

// Two-step sign in is for the platform admin, whose account reaches every gym.
const admin = [loginLimiter, authenticateAccount, authorize(['SUPER_ADMIN'])];
router.get('/2fa', authenticateAccount, authorize(['SUPER_ADMIN']), asyncHandler(twoFactorStatus));
router.post('/2fa/setup', ...admin, validate(twoFactorSetupSchema), asyncHandler(setupTwoFactor));
router.post('/2fa/enable', ...admin, validate(twoFactorCodeSchema), asyncHandler(enableTwoFactor));
router.post('/2fa/disable', ...admin, validate(twoFactorDisableSchema), asyncHandler(disableTwoFactor));

export default router;
