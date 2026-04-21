import { Router } from 'express';

import { CategoryController } from './categories.controller';
import {
  categoryIdParamsSchema,
  createCategoryBodySchema,
  getAllCategoriesQuerySchema,
  updateCategoryBodySchema,
  deleteBulkCategoryQuerySchema,
} from './categories.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const categoryController = new CategoryController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllCategoriesQuerySchema,
  }),
  categoryController.getAllCategories,
);

router.get(
  '/product-types',
  verifyUserToken,
  categoryController.getCategoryProductTypes,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: categoryIdParamsSchema,
  }),
  categoryController.getCategoryById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createCategoryBodySchema,
  }),
  categoryController.createCategory,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: categoryIdParamsSchema,
    body: updateCategoryBodySchema,
  }),
  categoryController.updateCategory,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkCategoryQuerySchema,
  }),
  categoryController.deleteCategoryBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: categoryIdParamsSchema,
  }),
  categoryController.deleteCategory,
);

export default router;

