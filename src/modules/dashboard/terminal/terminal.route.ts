import { Router } from 'express';
import { TerminalController } from './terminal.controller';
import {
  getAllTerminalsQuerySchema,
  terminalIdParamsSchema,
  updateTerminalBodySchema,
  deleteBulkTerminalQuerySchema,
  getAllTerminalDevicesQuerySchema,
  terminalDeviceIdParamsSchema,
  createTerminalDeviceBodySchema,
  updateTerminalDeviceBodySchema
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

// router.post(
//   '/',
//   verifyUserToken,
//   validateRequest({
//     body: createTerminalBodySchema,
//   }),
//   terminalController.createTerminal,
// );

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

// ============================================
// TERMINAL DEVICE ROUTES
// ============================================

router.get(
  '/devices',
  verifyUserToken,
  validateRequest({
    query: getAllTerminalDevicesQuerySchema,
  }),
  terminalController.getAllTerminalDevices,
);

router.get(
  '/devices/:id',
  verifyUserToken,
  validateRequest({
    params: terminalDeviceIdParamsSchema,
  }),
  terminalController.getTerminalDeviceById,
);

router.post(
  '/devices',
  verifyUserToken,
  validateRequest({
    body: createTerminalDeviceBodySchema,
  }),
  terminalController.createTerminalDevice,
);

router.put(
  '/devices/:id',
  verifyUserToken,
  validateRequest({
    params: terminalDeviceIdParamsSchema,
    body: updateTerminalDeviceBodySchema,
  }),
  terminalController.updateTerminalDevice,
);

router.delete(
  '/devices/:id',
  verifyUserToken,
  validateRequest({
    params: terminalDeviceIdParamsSchema,
  }),
  terminalController.deleteTerminalDevice,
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
