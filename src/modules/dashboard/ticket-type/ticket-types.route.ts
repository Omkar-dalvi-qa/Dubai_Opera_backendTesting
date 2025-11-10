import { Router } from 'express';

import { TicketTypeController } from './ticket-types.controller';
import {
  createTicketTypeBodySchema,
  getAllTicketTypesQuerySchema,
  ticketTypeIdParamsSchema,
  updateTicketTypeBodySchema,
} from './ticket-types.validator';
import { validateRequest } from '@/middleware/validateRequest';

const ticketTypeController = new TicketTypeController();

const router = Router();

router.get(
  '/',
  validateRequest({
    query: getAllTicketTypesQuerySchema,
  }),
  ticketTypeController.getAllTicketTypes,
);

router.get(
  '/:id',
  validateRequest({
    params: ticketTypeIdParamsSchema,
  }),
  ticketTypeController.getTicketTypeById,
);

router.post(
  '/',
  validateRequest({
    body: createTicketTypeBodySchema,
  }),
  ticketTypeController.createTicketType,
);

router.put(
  '/:id',
  validateRequest({
    params: ticketTypeIdParamsSchema,
    body: updateTicketTypeBodySchema,
  }),
  ticketTypeController.updateTicketType,
);

router.delete(
  '/:id',
  validateRequest({
    params: ticketTypeIdParamsSchema,
  }),
  ticketTypeController.deleteTicketType,
);

export default router;

