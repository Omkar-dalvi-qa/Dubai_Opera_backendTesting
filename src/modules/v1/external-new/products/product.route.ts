import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { ProductController } from './product.controller';
import {
  getEventListForBlogCMSQuerySchema,
  getProductBySlugQuerySchema,
  getProductsQuerySchema,
  productSlugParamsSchema,
} from './product.validators';

const productController = new ProductController();
const router = Router();

// Get all products accessible to the distributor
router.get(
  '/',
  validateRequest({
    query: getProductsQuerySchema,
  }),
  productController.getAllProducts.bind(productController),
);

// get event list for blog cms
router.get(
  '/get-events-list',
  validateRequest({
    query: getEventListForBlogCMSQuerySchema,
  }),
  productController.getAllEvents.bind(productController),
);

// get product by slug
router.get(
  '/:slug',
  validateRequest({
    params: productSlugParamsSchema,
    query: getProductBySlugQuerySchema,
  }),
  productController.getProductBySlug.bind(productController),
);

// get schedules by slug
router.get(
  '/:slug/schedules',
  validateRequest({
    params: productSlugParamsSchema,
    query: getProductBySlugQuerySchema,
  }),
  productController.getschedulesBySlug.bind(productController),
);

export default router;
