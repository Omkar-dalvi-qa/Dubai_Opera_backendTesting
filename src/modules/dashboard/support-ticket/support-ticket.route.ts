import express from 'express';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { createSupportTicketSchema, getAllSupportTicketsQuerySchema, idParamsSchema } from './support-ticket.validator';
import { SupportTicketController } from './support-ticket.controller';

const router = express.Router();

const supportTicketController = new SupportTicketController();


router.get(
    '/',
    verifyUserToken,
    validateRequest({
        query: getAllSupportTicketsQuerySchema,
    }),
    supportTicketController.getAllSupportTickets,
);

router.get(
    '/:id',
    verifyUserToken,
    validateRequest({
        params: idParamsSchema,
    }),
    supportTicketController.getSupportTicketById,
);

router.post(
    '/',
    verifyUserToken,
    validateRequest({
        body: createSupportTicketSchema,
    }),
    supportTicketController.createSupportTicket,
);

export default router;