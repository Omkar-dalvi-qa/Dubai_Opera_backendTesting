import { Router } from 'express';

import { CommonController } from './common.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const commonController = new CommonController();

const router = Router();

router.get('/payment-modes', verifyUserToken, commonController.getPaymentModes);

router.get('/currency-details', verifyUserToken, commonController.getCurrencyDetail);

router.get('/categories', verifyUserToken, commonController.getCategories);

router.get('/cash-register-details', verifyUserToken, commonController.getCashRegisterDetails);

router.get('/today-sales', verifyUserToken, commonController.getTodaySales);

router.get('/last-transaction-id', verifyUserToken, commonController.getLastTransactionId);

export default router;
