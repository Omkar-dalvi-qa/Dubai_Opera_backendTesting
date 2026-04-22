import express from 'express';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { assignTicketSchema, createSupportTicketSchema, getAllSupportTicketsQuerySchema, idParamsSchema, updateSupportTicketSchema } from './support-ticket.validator';
import { SupportTicketController } from './support-ticket.controller';
import upload from '@/middleware/imageUpload';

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
    upload.array('attachments', 10) as any,
    validateRequest({
        body: createSupportTicketSchema,
    }),
    supportTicketController.createSupportTicket,
);

router.put(
    '/:id',
    verifyUserToken,
    upload.array('attachments', 10) as any,
    validateRequest({
        params: idParamsSchema,
        body: updateSupportTicketSchema,
    }),
    supportTicketController.updateSupportTicket,
);

router.delete(
    '/:id',
    verifyUserToken,
    validateRequest({
        params: idParamsSchema,
    }),
    supportTicketController.deleteSupportTicket,
);

router.post(
    '/:id/assign',
    verifyUserToken,
    upload.none() as any,
    validateRequest({
        params: idParamsSchema,
        body: assignTicketSchema,
    }),
    supportTicketController.assignTicket,
);

export default router;