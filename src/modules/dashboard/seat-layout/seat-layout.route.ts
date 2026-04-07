import express from 'express';
import { SeatLayoutController } from './seat-layout.controller';
import {
  createScreenLayoutBodySchema,
  patchScreenLayoutBodySchema,
  saveSeatLayoutBodySchema,
  screenLayoutsByBusinessUnitQuerySchema,
  seatLayoutChartIdParamsSchema,
  seatLayoutLayoutIdParamsSchema,
  seatLayoutScreenIdParamsSchema,
  setActiveScreenLayoutBodySchema,
} from './seat-layout.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const controller = new SeatLayoutController();

const router: express.Router = express.Router();

router.get(
  '/charts/:chartId/resolve',
  validateRequest({ params: seatLayoutChartIdParamsSchema }),
  controller.resolveByChartId.bind(controller),
);

router.get(
  '/options/by-business-unit',
  verifyUserToken,
  validateRequest({ query: screenLayoutsByBusinessUnitQuerySchema }),
  controller.listLayoutsByBusinessUnit.bind(controller),
);

router.get(
  '/screens/:screenId/layouts',
  verifyUserToken,
  validateRequest({ params: seatLayoutScreenIdParamsSchema }),
  controller.listLayoutsByScreen.bind(controller),
);

router.post(
  '/screens/:screenId/layouts',
  verifyUserToken,
  validateRequest({
    params: seatLayoutScreenIdParamsSchema,
    body: createScreenLayoutBodySchema,
  }),
  controller.createLayout.bind(controller),
);

router.patch(
  '/screens/:screenId/active-layout',
  verifyUserToken,
  validateRequest({
    params: seatLayoutScreenIdParamsSchema,
    body: setActiveScreenLayoutBodySchema,
  }),
  controller.setActiveLayout.bind(controller),
);

router.get(
  '/screens/:screenId/seat-types',
  verifyUserToken,
  validateRequest({ params: seatLayoutScreenIdParamsSchema }),
  controller.getSeatTypes.bind(controller),
);

router.get(
  '/screens/:screenId/preview',
  verifyUserToken,
  validateRequest({ params: seatLayoutScreenIdParamsSchema }),
  controller.getPreviewLayoutByScreen.bind(controller),
);

/** Legacy: active/latest layout as editor payload */
router.get(
  '/screens/:screenId',
  verifyUserToken,
  validateRequest({ params: seatLayoutScreenIdParamsSchema }),
  controller.getEditorLayoutByScreen.bind(controller),
);

// --- Single layout by id (primary for editor) ---
router.patch(
  '/layouts/:layoutId',
  verifyUserToken,
  validateRequest({
    params: seatLayoutLayoutIdParamsSchema,
    body: patchScreenLayoutBodySchema,
  }),
  controller.patchLayout.bind(controller),
);

router.get(
  '/layouts/:layoutId/world-bounds',
  verifyUserToken,
  validateRequest({ params: seatLayoutLayoutIdParamsSchema }),
  controller.getWorldBoundsForLayout.bind(controller),
);

// Public embed: allow iframe/webview to load without login.
router.get(
  '/public/layouts/:layoutId/world-bounds',
  validateRequest({ params: seatLayoutLayoutIdParamsSchema }),
  controller.getWorldBoundsForLayout.bind(controller),
);

router.get(
  '/layouts/:layoutId',
  verifyUserToken,
  validateRequest({ params: seatLayoutLayoutIdParamsSchema }),
  controller.getEditorLayoutByLayoutId.bind(controller),
);

// Public embed: allow iframe/webview to load without login.
router.get(
  '/public/layouts/:layoutId',
  validateRequest({ params: seatLayoutLayoutIdParamsSchema }),
  controller.getEditorLayoutByLayoutId.bind(controller),
);

router.get(
  '/layouts/:layoutId/preview',
  verifyUserToken,
  validateRequest({ params: seatLayoutLayoutIdParamsSchema }),
  controller.getPreviewLayoutByLayoutId.bind(controller),
);

router.put(
  '/layouts/:layoutId',
  verifyUserToken,
  validateRequest({
    params: seatLayoutLayoutIdParamsSchema,
    body: saveSeatLayoutBodySchema,
  }),
  controller.saveLayoutByLayoutId.bind(controller),
);

router.post(
  '/layouts/:layoutId',
  verifyUserToken,
  validateRequest({
    params: seatLayoutLayoutIdParamsSchema,
    body: saveSeatLayoutBodySchema,
  }),
  controller.saveLayoutByLayoutId.bind(controller),
);

export default router;
