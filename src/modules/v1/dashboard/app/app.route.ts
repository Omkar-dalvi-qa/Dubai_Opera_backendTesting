import { Router } from 'express';
import { AppController } from './app.controller';
import {
  createAppBodySchema,
  getAllAppsQuerySchema,
  appIdParamsSchema,
  updateAppBodySchema,
} from './app.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const appController = new AppController();

const router = Router();

// App Routes (handles app and versions together)
router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllAppsQuerySchema,
  }),
  appController.getAllApps,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: appIdParamsSchema,
  }),
  appController.getAppById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createAppBodySchema,
  }),
  appController.createApp,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: appIdParamsSchema,
    body: updateAppBodySchema,
  }),
  appController.updateApp,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: appIdParamsSchema,
  }),
  appController.deleteApp,
);

export default router;

