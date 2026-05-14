import { Router } from 'express';
import { EventSeasonController } from './event-season.controller';
import {
  eventSeasonIdParamsSchema,
  createEventSeasonBodySchema,
  getAllEventSeasonQuerySchema,
  updateEventSeasonBodySchema,
  deleteBulkEventSeasonQuerySchema,
} from './event-season.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const eventSeasonController = new EventSeasonController();
const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllEventSeasonQuerySchema,
  }),
  eventSeasonController.getAllEventSeasons,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: eventSeasonIdParamsSchema,
  }),
  eventSeasonController.getEventSeasonById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createEventSeasonBodySchema,
  }),
  eventSeasonController.createEventSeason,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: eventSeasonIdParamsSchema,
    body: updateEventSeasonBodySchema,
  }),
  eventSeasonController.updateEventSeason,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkEventSeasonQuerySchema,
  }),
  eventSeasonController.deleteEventSeasonBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: eventSeasonIdParamsSchema,
  }),
  eventSeasonController.deleteEventSeason,
);

export default router;
