import { Router } from 'express';
import { TerminalController } from './terminal.controller';
// import { verifyUserToken } from '@/middleware/authmiddleware';

const terminalController = new TerminalController();

const router = Router();

router.post('/register', terminalController.createTerminal);
router.get('/verification-status/:terminal_code', terminalController.getTerminalVerificationStatus);
router.get('/is-alive/:terminal_code', terminalController.checkTerminalAlive);
router.get('/devices/:terminal_code', terminalController.getTerminalDevices);

export default router;
