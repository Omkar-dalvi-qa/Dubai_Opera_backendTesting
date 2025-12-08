import { Router } from 'express';

import { SessionController } from './session.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const sessionController = new SessionController();

const router = Router();

router.get(
  '/denomination/:country_id',
  verifyUserToken,
  sessionController.getDenominationByCountryId,
);

router.post('/start-session', verifyUserToken, sessionController.startSession);
router.post('/end-session', verifyUserToken, sessionController.endSession);
router.post('/calculate-closing-balance', verifyUserToken, sessionController.calculateClosingBalance);

export default router;
