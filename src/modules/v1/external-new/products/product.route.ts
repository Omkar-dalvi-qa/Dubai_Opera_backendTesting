import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { ProductController } from './product.controller';
import {
  getProductBySlugBodySchema,
  getProductBySlugQuerySchema,
  getProductsQuerySchema,
  productSlugParamsSchema,
} from './product.validators';

const productController = new ProductController();
const router = Router();

router.get('/health', productController.getHealth.bind(productController));

// Get all products accessible to the distributor
router.get(
  '/',
  validateRequest({
    query: getProductsQuerySchema,
  }),
  productController.getAllProducts.bind(productController),
);

// get product by slug
router.post(
  '/:slug',
  validateRequest({
    params: productSlugParamsSchema,
    query: getProductBySlugQuerySchema,
    body: getProductBySlugBodySchema,
  }),
  productController.getProductBySlug.bind(productController),
);


export default router;
