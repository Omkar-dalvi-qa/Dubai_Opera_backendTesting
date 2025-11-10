import { Router } from 'express';

import { TicketClassController } from './ticket-classes.controller';
import {
  createTicketClassBodySchema,
  getAllTicketClassesQuerySchema,
  ticketClassIdParamsSchema,
  updateTicketClassBodySchema,
} from './ticket-classes.validator';
import { validateRequest } from '@/middleware/validateRequest';

const ticketClassController = new TicketClassController();

const router = Router();

router.get(
  '/',
  validateRequest({
    query: getAllTicketClassesQuerySchema,
  }),
  ticketClassController.getAllTicketClasses,
);

router.get(
  '/:id',
  validateRequest({
    params: ticketClassIdParamsSchema,
  }),
  ticketClassController.getTicketClassById,
);

router.post(
  '/',
  validateRequest({
    body: createTicketClassBodySchema,
  }),
  ticketClassController.createTicketClass,
);

router.put(
  '/:id',
  validateRequest({
    params: ticketClassIdParamsSchema,
    body: updateTicketClassBodySchema,
  }),
  ticketClassController.updateTicketClass,
);

router.delete(
  '/:id',
  validateRequest({
    params: ticketClassIdParamsSchema,
  }),
  ticketClassController.deleteTicketClass,
);

export default router;

