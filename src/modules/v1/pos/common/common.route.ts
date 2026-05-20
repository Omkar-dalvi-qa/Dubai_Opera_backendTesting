import { Router } from 'express';

import { CommonController } from './common.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { requireActivePosSession } from '@/middleware/requireActivePosSession';

const commonController = new CommonController();

const router = Router();

router.get(
  '/payment-modes',
  verifyUserToken,
  requireActivePosSession,
  commonController.getPaymentModes,
);

router.get(
  '/currency-details',
  verifyUserToken,
  requireActivePosSession,
  commonController.getCurrencyDetail,
);

router.get('/categories', verifyUserToken, requireActivePosSession, commonController.getCategories);

router.get(
  '/cash-register-details',
  verifyUserToken,
  requireActivePosSession,
  commonController.getCashRegisterDetails,
);

router.get(
  '/today-sales',
  verifyUserToken,
  requireActivePosSession,
  commonController.getTodaySales,
);

router.get(
  '/last-transaction-id',
  verifyUserToken,
  requireActivePosSession,
  commonController.getLastTransactionId,
);

router.get(
  '/countries',
  verifyUserToken,
  requireActivePosSession,
  commonController.getCountries,
);

router.post(
  '/ticket-pdf',
  commonController.getTicketPdf,
);

export default router;
