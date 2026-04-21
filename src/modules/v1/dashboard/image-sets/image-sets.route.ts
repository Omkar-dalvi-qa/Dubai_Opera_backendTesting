import { Router } from 'express';
import { ImageSetController } from './image-sets.controller';
import {
  createImageSetBodySchema,
  getAllImageSetsQuerySchema,
  imageSetIdParamsSchema,
  updateImageSetBodySchema,
  deleteBulkImageSetQuerySchema,
} from './image-sets.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const imageSetController = new ImageSetController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllImageSetsQuerySchema,
  }),
  imageSetController.getAllImageSets.bind(imageSetController),
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: imageSetIdParamsSchema,
  }),
  imageSetController.getImageSetById.bind(imageSetController),
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createImageSetBodySchema,
  }),
  imageSetController.createImageSet.bind(imageSetController),
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: imageSetIdParamsSchema,
    body: updateImageSetBodySchema,
  }),
  imageSetController.updateImageSet.bind(imageSetController),
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkImageSetQuerySchema,
  }),
  imageSetController.deleteImageSetBulk.bind(imageSetController),
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: imageSetIdParamsSchema,
  }),
  imageSetController.deleteImageSet.bind(imageSetController),
);

export default router;

