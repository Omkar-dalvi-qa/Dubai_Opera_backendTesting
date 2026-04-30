import { Router } from 'express';

import { EventSeriesController } from './event-series.controller';
import {
  createEventSeriesBodySchema,
  deleteBulkEventSeriesQuerySchema,
  eventSeriesIdParamsSchema,
  getAllEventSeriesQuerySchema,
  updateEventSeriesBodySchema,
} from './event-series.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { checkUserPermission, verifyUserToken } from '@/middleware/authmiddleware';

const eventSeriesController = new EventSeriesController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  checkUserPermission('/event-series', 'can_read'),
  validateRequest({
    query: getAllEventSeriesQuerySchema,
  }),
  eventSeriesController.getAllEventSeries,
);

router.get(
  '/:id',
  verifyUserToken,
  checkUserPermission('/event-series', 'can_read'),
  validateRequest({
    params: eventSeriesIdParamsSchema,
  }),
  eventSeriesController.getEventSeriesById,
);

router.post(
  '/',
  verifyUserToken,
  checkUserPermission('/event-series', 'can_create'),
  validateRequest({
    body: createEventSeriesBodySchema,
  }),
  eventSeriesController.createEventSeries,
);

router.put(
  '/:id',
  verifyUserToken,
  checkUserPermission('/event-series', 'can_update'),
  validateRequest({
    params: eventSeriesIdParamsSchema,
    body: updateEventSeriesBodySchema,
  }),
  eventSeriesController.updateEventSeries,
);

router.delete(
  '/',
  verifyUserToken,
  checkUserPermission('/event-series', 'can_delete'),
  validateRequest({
    query: deleteBulkEventSeriesQuerySchema,
  }),
  eventSeriesController.deleteEventSeriesBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  checkUserPermission('/event-series', 'can_delete'),
  validateRequest({
    params: eventSeriesIdParamsSchema,
  }),
  eventSeriesController.deleteEventSeries,
);

export default router;
