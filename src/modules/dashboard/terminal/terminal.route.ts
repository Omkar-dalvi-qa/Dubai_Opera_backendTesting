import { Router } from 'express';
import { TerminalController } from './terminal.controller';
import {
  getAllTerminalsQuerySchema,
  terminalIdParamsSchema,
  updateTerminalBodySchema,
  deleteBulkTerminalQuerySchema,
} from './terminal.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const terminalController = new TerminalController();

const router = Router();

// ============================================
// TERMINAL ROUTES
// ============================================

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
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkTerminalQuerySchema,
  }),
  terminalController.deleteTerminalBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: terminalIdParamsSchema,
  }),
  terminalController.deleteTerminal,
);

router.get(
  '/:id/last-active-time',
  verifyUserToken,
  validateRequest({
    params: terminalIdParamsSchema,
  }),
  terminalController.getLastActiveTime,
);

export default router;
