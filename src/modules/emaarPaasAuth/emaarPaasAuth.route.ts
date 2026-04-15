import { Router } from 'express';

import { validateRequest, validateQuery } from '@/middleware/validateRequest';

import { EmaarPaasAuthController } from './emaarPaasAuth.controller';
import {
  emaarPassAuthorizeUrlQuerySchema,
  emaarPassProfileBodySchema,
  emaarPassRefreshBodySchema,
  emaarPassTokenExchangeBodySchema,
} from './emaarPaasAuth.validator';

const controller = new EmaarPaasAuthController();
const router = Router();

// Backend-driven redirects (frontend only navigates here)
router.get('/start/sign-in', controller.startSignIn.bind(controller));
router.get('/start/sign-up', controller.startSignUp.bind(controller));
router.get('/callback', controller.callback.bind(controller));

router.get(
  '/sign-in-url',
  validateQuery(emaarPassAuthorizeUrlQuerySchema),
  controller.getSignInUrl.bind(controller),
);

router.get(
  '/sign-up-url',
  validateQuery(emaarPassAuthorizeUrlQuerySchema),
  controller.getSignUpUrl.bind(controller),
);

router.post(
  '/token',
  validateRequest({ body: emaarPassTokenExchangeBodySchema }),
  controller.exchangeCode.bind(controller),
);

router.post(
  '/login',
  validateRequest({ body: emaarPassTokenExchangeBodySchema }),
  controller.exchangeCodeAndLogin.bind(controller),
);

router.post(
  '/refresh',
  validateRequest({ body: emaarPassRefreshBodySchema }),
  controller.refreshToken.bind(controller),
);

router.post(
  '/profile',
  validateRequest({ body: emaarPassProfileBodySchema }),
  controller.getProfile.bind(controller),
);

export default router;
