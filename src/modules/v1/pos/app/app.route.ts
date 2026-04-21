import { Router } from 'express';
import { AppController } from './app.controller';
import { getLatestVersionQuerySchema } from './app.validator';
import { validateRequest } from '@/middleware/validateRequest';
// import { verifyUserToken } from '@/middleware/authmiddleware';

const appController = new AppController();

const router = Router();

router.get(
  '/latest-version',
  // verifyUserToken,
  validateRequest({
    query: getLatestVersionQuerySchema,
  }),
  appController.getLatestVersionByPlatform,
);

export default router;

