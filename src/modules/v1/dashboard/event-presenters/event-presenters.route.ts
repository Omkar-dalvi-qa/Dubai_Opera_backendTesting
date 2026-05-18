import { Router } from 'express';

import { EventPresentersController } from './event-presenters.controller';
import {
  createEventPresenterBodySchema,
  deleteBulkEventPresentersQuerySchema,
  eventPresenterIdParamsSchema,
  getAllEventPresentersQuerySchema,
  updateEventPresenterBodySchema,
} from './event-presenters.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const controller = new EventPresentersController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllEventPresentersQuerySchema,
  }),
  controller.getAllEventPresenters.bind(controller),
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: eventPresenterIdParamsSchema,
  }),
  controller.getEventPresenterById.bind(controller),
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createEventPresenterBodySchema,
  }),
  controller.createEventPresenter.bind(controller),
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: eventPresenterIdParamsSchema,
    body: updateEventPresenterBodySchema,
  }),
  controller.updateEventPresenter.bind(controller),
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkEventPresentersQuerySchema,
  }),
  controller.deleteEventPresentersBulk.bind(controller),
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: eventPresenterIdParamsSchema,
  }),
  controller.deleteEventPresenter.bind(controller),
);

export default router;
