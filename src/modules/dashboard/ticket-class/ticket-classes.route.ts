import { Router } from 'express';

import { TicketClassController } from './ticket-classes.controller';
import {
  createTicketClassBodySchema,
  getAllTicketClassesQuerySchema,
  ticketClassIdParamsSchema,
  updateTicketClassBodySchema,
  deleteBulkTicketClassQuerySchema,
} from './ticket-classes.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const ticketClassController = new TicketClassController();

const router = Router();

router.get(
  '/by-ticket-type',
  verifyUserToken,
  ticketClassController.getTicketClassesByTicketType,
);

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllTicketClassesQuerySchema,
  }),
  ticketClassController.getAllTicketClasses,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: ticketClassIdParamsSchema,
  }),
  ticketClassController.getTicketClassById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createTicketClassBodySchema,
  }),
  ticketClassController.createTicketClass,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: ticketClassIdParamsSchema,
    body: updateTicketClassBodySchema,
  }),
  ticketClassController.updateTicketClass,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkTicketClassQuerySchema,
  }),
  ticketClassController.deleteTicketClassBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: ticketClassIdParamsSchema,
  }),
  ticketClassController.deleteTicketClass,
);

export default router;
