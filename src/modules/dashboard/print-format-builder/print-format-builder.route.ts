import { Router } from 'express';
import { PrintFormatBuilderController } from './print-format-builder.controller';
import {
  createPrintFormatBuilderBodySchema,
  getAllPrintFormatBuildersQuerySchema,
  printFormatBuilderIdParamsSchema,
  updatePrintFormatBuilderBodySchema,
} from './print-format-builder.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const printFormatBuilderController = new PrintFormatBuilderController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllPrintFormatBuildersQuerySchema,
  }),
  printFormatBuilderController.getAllPrintFormatBuilders,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: printFormatBuilderIdParamsSchema,
  }),
  printFormatBuilderController.getPrintFormatBuilderById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createPrintFormatBuilderBodySchema,
  }),
  printFormatBuilderController.createPrintFormatBuilder,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: printFormatBuilderIdParamsSchema,
    body: updatePrintFormatBuilderBodySchema,
  }),
  printFormatBuilderController.updatePrintFormatBuilder,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: printFormatBuilderIdParamsSchema,
  }),
  printFormatBuilderController.deletePrintFormatBuilder,
);

router.get(
  '/transaction/:transaction_id',
  verifyUserToken,
  printFormatBuilderController.getReservationPrintData,
);

router.get(
  '/:id/export/html',
  verifyUserToken,
  validateRequest({
    params: printFormatBuilderIdParamsSchema,
  }),
  printFormatBuilderController.exportHtml,
);

router.get(
  '/:id/export/sdk',
  verifyUserToken,
  validateRequest({
    params: printFormatBuilderIdParamsSchema,
  }),
  printFormatBuilderController.exportSdk,
);

router.post(
  '/generate/html',
  verifyUserToken,
  printFormatBuilderController.generateHTMLForLayout,
);

export default router;
