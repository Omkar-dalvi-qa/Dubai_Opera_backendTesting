import { Router } from 'express';
import { TerminalController } from './terminal.controller';
import {
    createTerminalBodySchema,
    getAllTerminalsQuerySchema,
    terminalIdParamsSchema,
    updateTerminalBodySchema,
    heartbeatBodySchema,
} from './terminal.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const terminalController = new TerminalController();

const router = Router();

router.get(
    '/',
    verifyUserToken,
    validateRequest({
        query: getAllTerminalsQuerySchema,
    }),
    terminalController.getAllTerminals,
);

router.get(
    '/:id',
    verifyUserToken,
    validateRequest({
        params: terminalIdParamsSchema,
    }),
    terminalController.getTerminalById,
);

router.post(
    '/',
    verifyUserToken,
    validateRequest({
        body: createTerminalBodySchema,
    }),
    terminalController.createTerminal,
);

router.put(
    '/:id',
    verifyUserToken,
    validateRequest({
        params: terminalIdParamsSchema,
        body: updateTerminalBodySchema,
    }),
    terminalController.updateTerminal,
);

router.delete(
    '/:id',
    verifyUserToken,
    validateRequest({
        params: terminalIdParamsSchema,
    }),
    terminalController.deleteTerminal,
);

// Heartbeat endpoint (no auth required for POS terminals)
router.post(
    '/heartbeat',
    validateRequest({
        body: heartbeatBodySchema,
    }),
    terminalController.receiveHeartbeat,
);

// Check offline terminals (can be called by cron job or manually)
router.get('/check-offline', terminalController.checkOfflineTerminals);

export default router;
