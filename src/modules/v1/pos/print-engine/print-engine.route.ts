import { Router } from 'express';
import { PrintEngineController } from './print-engine.controller';
import { getPrintDataQuerySchema } from './print-engine.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const printEngineController = new PrintEngineController();

const router = Router();

router.get(
  '/print-data',
  verifyUserToken,
  validateRequest({
    query: getPrintDataQuerySchema,
  }),
  printEngineController.generatePrintData,
);

router.get(
  '/print-last-receipt',
  verifyUserToken,
  printEngineController.generateLastReceipt,
);

export default router;
