import { Router } from 'express';

import { SessionController } from './denomination.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const sessionController = new SessionController();

const router = Router();

router.get(
  '',
  verifyUserToken,
  sessionController.getDenomination,
);


export default router;
