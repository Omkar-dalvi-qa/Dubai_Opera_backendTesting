import { Router } from 'express';

import { TicketTypeController } from './ticket-types.controller';
import {
  createTicketTypeBodySchema,
  getAllTicketTypesQuerySchema,
  ticketTypeIdParamsSchema,
  updateTicketTypeBodySchema,
} from './ticket-types.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const ticketTypeController = new TicketTypeController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllTicketTypesQuerySchema,
  }),
  ticketTypeController.getAllTicketTypes,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: ticketTypeIdParamsSchema,
  }),
  ticketTypeController.getTicketTypeById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createTicketTypeBodySchema,
  }),
  ticketTypeController.createTicketType,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: ticketTypeIdParamsSchema,
    body: updateTicketTypeBodySchema,
  }),
  ticketTypeController.updateTicketType,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: ticketTypeIdParamsSchema,
  }),
  ticketTypeController.deleteTicketType,
);

export default router;

