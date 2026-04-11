import express from 'express';
import { ScreenController } from './screen.controller';
import {
  createScreenBodySchema,
  deleteBulkScreenQuerySchema,
  getAllScreensQuerySchema,
  getScreensForSchedulerQuerySchema,
  screenIdParamsSchema,
  updateScreenBodySchema,
} from './screen.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const screenController = new ScreenController();

const router: express.Router = express.Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllScreensQuerySchema,
  }),
  screenController.getAllScreens.bind(screenController),
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createScreenBodySchema,
  }),
  screenController.createScreen.bind(screenController),
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkScreenQuerySchema,
  }),
  screenController.deleteScreenBulk.bind(screenController),
);

router.get(
  '/for-scheduler',
  verifyUserToken,
  validateRequest({
    query: getScreensForSchedulerQuerySchema,
  }),
  screenController.getScreensForScheduler.bind(screenController),
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: screenIdParamsSchema,
  }),
  screenController.getScreenById.bind(screenController),
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: screenIdParamsSchema,
    body: updateScreenBodySchema,
  }),
  screenController.updateScreen.bind(screenController),
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: screenIdParamsSchema,
  }),
  screenController.deleteScreen.bind(screenController),
);

export default router;
