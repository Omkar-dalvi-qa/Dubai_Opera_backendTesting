import { Router } from 'express';
import { TerminalController } from './terminal.controller';
// import { verifyUserToken } from '@/middleware/authmiddleware';

const terminalController = new TerminalController();

const router = Router();

router.post('/register', terminalController.createTerminal);
router.get('/verification-status/:terminal_code', terminalController.getTerminalVerificationStatus);
router.get('/check-alive/:terminal_code', terminalController.checkTerminalAlive);

export default router;
