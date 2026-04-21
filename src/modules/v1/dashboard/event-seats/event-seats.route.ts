import express from 'express';
import { EventSeatsController } from './event-seats.controller';
import {
  listEventSeatsQuerySchema,
  listEventSeatsWorldViewportQuerySchema,
  syncEventSeatsFromLayoutBodySchema,
  syncWorldPositionsFromLayoutBodySchema,
  eventSeatSummaryQuerySchema,
} from './event-seats.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const controller = new EventSeatsController();

const router: express.Router = express.Router();

router.post(
  '/sync-from-layout',
  verifyUserToken,
  validateRequest({ body: syncEventSeatsFromLayoutBodySchema }),
  controller.syncFromLayout.bind(controller),
);

// Public embed: best-effort sync for iframe webview (no auth).
router.post(
  '/public/sync-from-layout',
  validateRequest({ body: syncEventSeatsFromLayoutBodySchema }),
  controller.syncFromLayout.bind(controller),
);

router.post(
  '/sync-world-from-layout',
  verifyUserToken,
  validateRequest({ body: syncWorldPositionsFromLayoutBodySchema }),
  controller.syncWorldPositionsFromLayout.bind(controller),
);

// Public embed: best-effort world sync for iframe webview (no auth).
router.post(
  '/public/sync-world-from-layout',
  validateRequest({ body: syncWorldPositionsFromLayoutBodySchema }),
  controller.syncWorldPositionsFromLayout.bind(controller),
);

router.get(
  '/summary',
  verifyUserToken,
  validateRequest({ query: eventSeatSummaryQuerySchema }),
  controller.summary.bind(controller),
);

router.get(
  '/public/summary',
  validateRequest({ query: eventSeatSummaryQuerySchema }),
  controller.summary.bind(controller),
);

router.get(
  '/world-viewport',
  verifyUserToken,
  validateRequest({ query: listEventSeatsWorldViewportQuerySchema }),
  controller.listByWorldViewport.bind(controller),
);

router.get(
  '/public/world-viewport',
  validateRequest({ query: listEventSeatsWorldViewportQuerySchema }),
  controller.listByWorldViewport.bind(controller),
);

router.get(
  '/',
  verifyUserToken,
  validateRequest({ query: listEventSeatsQuerySchema }),
  controller.listByViewport.bind(controller),
);

export default router;
