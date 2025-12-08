import { Router } from 'express';

import SessionRoute from './session/session.route';
import CommonRoute from './common/common.route';
import DenominationRoute from './denomination/denomination.route';

const router = Router();

router.use('/session', SessionRoute);
router.use('/denomination', DenominationRoute);
router.use('/common', CommonRoute);

export default router;
