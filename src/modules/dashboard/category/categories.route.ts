import { Router } from 'express';

import { CategoryController } from './categories.controller';
import {
  categoryIdParamsSchema,
  createCategoryBodySchema,
  getAllCategoriesQuerySchema,
  updateCategoryBodySchema,
} from './categories.validator';
import { validateRequest } from '@/middleware/validateRequest';

const categoryController = new CategoryController();

const router = Router();

router.get(
  '/',
  validateRequest({
    query: getAllCategoriesQuerySchema,
  }),
  categoryController.getAllCategories,
);

router.get(
  '/:id',
  validateRequest({
    params: categoryIdParamsSchema,
  }),
  categoryController.getCategoryById,
);

router.post(
  '/',
  validateRequest({
    body: createCategoryBodySchema,
  }),
  categoryController.createCategory,
);

router.put(
  '/:id',
  validateRequest({
    params: categoryIdParamsSchema,
    body: updateCategoryBodySchema,
  }),
  categoryController.updateCategory,
);

router.delete(
  '/:id',
  validateRequest({
    params: categoryIdParamsSchema,
  }),
  categoryController.deleteCategory,
);

export default router;

