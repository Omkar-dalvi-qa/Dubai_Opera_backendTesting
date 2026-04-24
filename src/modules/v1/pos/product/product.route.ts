import { Router } from 'express';

import { ProductController } from './product.controller';
import {
  getAllProductsQuerySchema,
  getProductsSearchParamsSchema,
  getProductsSearchQuerySchema,
} from './product.validator';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { requireActivePosSession } from '@/middleware/requireActivePosSession';

const productController = new ProductController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  requireActivePosSession,
  validateRequest({ query: getAllProductsQuerySchema }),
  productController.getAllProducts,
);

router.get(
  '/search/:product_type',
  verifyUserToken,
  requireActivePosSession,
  validateRequest({ params: getProductsSearchParamsSchema, query: getProductsSearchQuerySchema }),
  productController.getProductsSearch,
);

export default router;
