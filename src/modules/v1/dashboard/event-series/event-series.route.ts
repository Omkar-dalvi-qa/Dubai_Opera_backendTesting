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
import { verifyUserToken } from '@/middleware/authmiddleware';

const eventSeriesController = new EventSeriesController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllEventSeriesQuerySchema,
  }),
  eventSeriesController.getAllEventSeries,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: eventSeriesIdParamsSchema,
  }),
  eventSeriesController.getEventSeriesById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createEventSeriesBodySchema,
  }),
  eventSeriesController.createEventSeries,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: eventSeriesIdParamsSchema,
    body: updateEventSeriesBodySchema,
  }),
  eventSeriesController.updateEventSeries,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkEventSeriesQuerySchema,
  }),
  eventSeriesController.deleteEventSeriesBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: eventSeriesIdParamsSchema,
  }),
  eventSeriesController.deleteEventSeries,
);

export default router;
