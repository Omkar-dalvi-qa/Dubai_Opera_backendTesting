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
  '/last-order-number',
  verifyUserToken,
  requireActivePosSession,
  commonController.getLastOrderNumber,
);

router.get(
  '/countries',
  verifyUserToken,
  requireActivePosSession,
  commonController.getCountries,
);

router.post(
  '/verify-supervisor',
  verifyUserToken,
  requireActivePosSession,
  commonController.verifySupervisor,
);

router.get(
  '/apple-calender-ics/:barcode',
  commonController.getAppleCalenderIcs,
);

router.post(
  '/ticket-pdf',
  commonController.getTicketPdf,
);

router.post(
  '/receipt-pdf',
  commonController.getReceiptPdf,
);

router.post(
  '/print-ticket-pdf',
  commonController.getTicketPrintPdf,
);

router.get(
  '/enable-pos-print/:order_number',
  verifyUserToken,
  requireActivePosSession,
  commonController.enablePosPrint,
);

export default router;
