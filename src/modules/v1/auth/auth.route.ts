import { Router } from 'express';

import { AuthController } from './auth.controller';
import {
  loginBodySchema,
  forgotPasswordBodySchema,
  resetPasswordBodySchema,
} from './auth.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';
import {
  authLoginRateLimit,
  authForgotPasswordRateLimit,
  authResetPasswordRateLimit,
} from '@/middleware/authRateLimit';

const authController = new AuthController();

const router = Router();

router.post(
  '/login',
  validateRequest({
    body: loginBodySchema,
  }),
  authLoginRateLimit,
  authController.login,
);

router.post(
  '/forgot-password',
  validateRequest({
    body: forgotPasswordBodySchema,
  }),
  authForgotPasswordRateLimit,
  authController.forgotPassword,
);

router.post(
  '/reset-password',
  validateRequest({
    body: resetPasswordBodySchema,
  }),
  authResetPasswordRateLimit,
  authController.resetPassword,
);

router.post(
  '/set-user-properties',
  // validateRequest({
  //   body: setUserActivePropertiesBodySchema,
  // }),
  verifyUserToken,
  authController.setUserActiveProperties,
);

router.post(
  '/logout',
  verifyUserToken,
  authController.logout,
);

export default router;

