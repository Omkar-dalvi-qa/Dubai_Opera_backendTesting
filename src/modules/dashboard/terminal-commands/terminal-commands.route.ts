import { Router } from 'express';
import { TerminalCommandsController } from './terminal-commands.controller';
import {
  terminalCommandIdParamsSchema,
  createTerminalCommandBodySchema,
  updateTerminalCommandBodySchema,
} from './terminal-commands.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const controller = new TerminalCommandsController();
const router = Router();



router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: terminalCommandIdParamsSchema,
  }),
  controller.getById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createTerminalCommandBodySchema,
  }),
  controller.create,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: terminalCommandIdParamsSchema,
    body: updateTerminalCommandBodySchema,
  }),
  controller.update,
);



export default router;
