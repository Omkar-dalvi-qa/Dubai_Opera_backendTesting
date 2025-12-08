import { Router } from 'express';

import { SessionController } from './session.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const sessionController = new SessionController();

const router = Router();

router.get(
  '/denomination',
  verifyUserToken,
  sessionController.getDenomination,
);

router.post('/start-session', verifyUserToken, sessionController.startSession);
router.post('/check-session', verifyUserToken, sessionController.checkSession);
router.post('/end-session', verifyUserToken, sessionController.endSession);
router.post('/calculate-closing-balance', verifyUserToken, sessionController.calculateClosingBalance);

export default router;
