import { Router } from 'express';

import { EventPartnersController } from './event-partners.controller';
import {
  createEventPartnerBodySchema,
  deleteBulkEventPartnersQuerySchema,
  eventPartnerIdParamsSchema,
  getAllEventPartnersQuerySchema,
  updateEventPartnerBodySchema,
} from './event-partners.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const controller = new EventPartnersController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllEventPartnersQuerySchema,
  }),
  controller.getAllEventPartners.bind(controller),
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: eventPartnerIdParamsSchema,
  }),
  controller.getEventPartnerById.bind(controller),
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createEventPartnerBodySchema,
  }),
  controller.createEventPartner.bind(controller),
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: eventPartnerIdParamsSchema,
    body: updateEventPartnerBodySchema,
  }),
  controller.updateEventPartner.bind(controller),
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkEventPartnersQuerySchema,
  }),
  controller.deleteEventPartnersBulk.bind(controller),
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: eventPartnerIdParamsSchema,
  }),
  controller.deleteEventPartner.bind(controller),
);

export default router;
