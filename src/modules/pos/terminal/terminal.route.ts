import { Router } from 'express';
import { TerminalController } from './terminal.controller';
// import { verifyUserToken } from '@/middleware/authmiddleware';

const terminalController = new TerminalController();

const router = Router();

router.post('/', terminalController.createTerminal);

export default router;
