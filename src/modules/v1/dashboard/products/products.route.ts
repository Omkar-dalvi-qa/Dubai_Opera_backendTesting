import { Router } from 'express';

import { ProductController } from './products.controller';
import {
  createProductBodySchema,
  detDateTimeVerifyBodySchema,
  detPriceMapperUpdateBodySchema,
  detScheduleSyncBodySchema,
  detSyncBodySchema,
  getDetPriceMapperQuerySchema,
  getDetPriceMapperVoucherQuerySchema,
  getAllProductsQuerySchema,
  getProductsByDistributionChannelQuerySchema,
  productIdParamsSchema,
  updateProductBodySchema,
  deleteBulkProductQuerySchema,
  // getAllTimeSlotRangesParamsSchema
} from './products.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const productController = new ProductController();

const router = Router();

router.get(
  '/bundle-items',
  verifyUserToken,
  productController.getBundleItems,
);

router.get(
  '/time-slots',
  verifyUserToken,
  // validateRequest({
  //   query: getAllTimeSlotRangesParamsSchema, 
  // }),
  productController.getAllTimeSlotRanges,
);

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllProductsQuerySchema,
  }),
  productController.getAllProducts,
);

router.get(
  '/by-distribution-channel',
  verifyUserToken,
  validateRequest({
    query: getProductsByDistributionChannelQuerySchema,
  }),
  productController.getProductsByDistributionChannel,
);

router.get(
  '/ticket-types',
  verifyUserToken,
  productController.getTicketTypesByProducts,
);

router.get(
  '/det/price-mapper',
  verifyUserToken,
  validateRequest({
    query: getDetPriceMapperVoucherQuerySchema,
  }),
  productController.getProductDetPriceMapperByVoucher,
);

router.get(
  '/:id/det/price-mapper',
  verifyUserToken,
  validateRequest({
    params: productIdParamsSchema,
    query: getDetPriceMapperQuerySchema,
  }),
  productController.getProductDetPriceMapper,
);

router.put(
  '/:id/det/price-mapper',
  verifyUserToken,
  validateRequest({
    params: productIdParamsSchema,
    body: detPriceMapperUpdateBodySchema,
  }),
  productController.updateProductDetPriceMapper,
);

router.get(
  '/:id/audit-logs',
  verifyUserToken,
  validateRequest({
    params: productIdParamsSchema,
  }),
  productController.getProductAuditLogs,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: productIdParamsSchema,
  }),
  productController.getProductById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createProductBodySchema,
  }),
  productController.createProduct,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: productIdParamsSchema,
    body: updateProductBodySchema,
  }),
  productController.updateProduct,
);

router.post(
  '/det/verify-datetime',
  verifyUserToken,
  validateRequest({
    body: detDateTimeVerifyBodySchema,
  }),
  productController.verifyDetPerformanceDateTime,
);

router.post(
  '/det/sync-schedule',
  verifyUserToken,
  validateRequest({
    body: detScheduleSyncBodySchema,
  }),
  productController.syncDetPerformanceBySchedule,
);

router.post(
  '/:id/det/sync',
  verifyUserToken,
  validateRequest({
    params: productIdParamsSchema,
    body: detSyncBodySchema,
  }),
  productController.syncDetPerformanceData,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkProductQuerySchema,
  }),
  productController.deleteProductBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: productIdParamsSchema,
  }),
  productController.deleteProduct,
);

export default router;

