import { Router } from 'express';

import SessionRoute from './session/session.route';
import CommonRoute from './common/common.route';

const router = Router();

router.use('/session', SessionRoute);
router.use('/common', CommonRoute);

export default router;
