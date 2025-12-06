import { Router } from 'express';

import { CommonController } from './common.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const commonController = new CommonController();

const router = Router();

router.get('/payment-modes', verifyUserToken, commonController.getPaymentModes);

router.get('/categories', verifyUserToken, commonController.getCategories);

export default router;
