import { Router } from 'express';
import { PrintEngineController } from './print-engine.controller';
import { getHtmlQuerySchema } from './print-engine.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const printEngineController = new PrintEngineController();

const router = Router();

router.get(
  '/html',
  verifyUserToken,
  validateRequest({
    query: getHtmlQuerySchema,
  }),
  printEngineController.getHtml,
);

router.post(
  '/html-to-pdf',
  verifyUserToken,
  printEngineController.getHtmlToPdf,
);

export default router;
