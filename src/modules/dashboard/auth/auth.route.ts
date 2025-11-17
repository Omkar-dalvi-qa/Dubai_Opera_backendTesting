import { Router } from 'express';

import { AuthController } from './auth.controller';
import { loginBodySchema } from './auth.validator';
import { validateRequest } from '@/middleware/validateRequest';

const authController = new AuthController();

const router = Router();

router.post(
  '/login',
  validateRequest({
    body: loginBodySchema,
  }),
  authController.login,
);

export default router;

