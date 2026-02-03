import { Router } from 'express';

import { ProductController } from './product.controller';
import { getAllProductsQuerySchema } from './product.validator';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';

const productController = new ProductController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({ query: getAllProductsQuerySchema }),
  productController.getAllProducts,
);

export default router;
