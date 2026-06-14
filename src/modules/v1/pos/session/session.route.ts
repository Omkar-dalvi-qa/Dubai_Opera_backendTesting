import { Router } from 'express';

import { SessionController } from './session.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { requireActivePosSession } from '@/middleware/requireActivePosSession';

const sessionController = new SessionController();

const router = Router();

router.post(
  '/existing-session-check',
  verifyUserToken,
  sessionController.existingSessionCheck,
);
router.post('/start-session', verifyUserToken, sessionController.startSession);
router.post('/check-session', verifyUserToken, sessionController.checkSession);

router.post('/end-session', verifyUserToken, requireActivePosSession, sessionController.endSession);
router.post(
  '/close-shift-report/pdf',
  verifyUserToken,
  sessionController.downloadCloseShiftReportPdf,
);
// router.post('/calculate-closing-balance', verifyUserToken, sessionController.calculateClosingBalance);

export default router;
