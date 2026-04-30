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
import { checkUserPermission, verifyUserToken } from '@/middleware/authmiddleware';

const imageSetController = new ImageSetController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  checkUserPermission('/image-sets', 'can_read'),
  validateRequest({
    query: getAllImageSetsQuerySchema,
  }),
  imageSetController.getAllImageSets.bind(imageSetController),
);

router.get(
  '/:id',
  verifyUserToken,
  checkUserPermission('/image-sets', 'can_read'),
  validateRequest({
    params: imageSetIdParamsSchema,
  }),
  imageSetController.getImageSetById.bind(imageSetController),
);

router.post(
  '/',
  verifyUserToken,
  checkUserPermission('/image-sets', 'can_create'),
  validateRequest({
    body: createImageSetBodySchema,
  }),
  imageSetController.createImageSet.bind(imageSetController),
);

router.put(
  '/:id',
  verifyUserToken,
  checkUserPermission('/image-sets', 'can_update'),
  validateRequest({
    params: imageSetIdParamsSchema,
    body: updateImageSetBodySchema,
  }),
  imageSetController.updateImageSet.bind(imageSetController),
);

router.delete(
  '/',
  verifyUserToken,
  checkUserPermission('/image-sets', 'can_delete'),
  validateRequest({
    query: deleteBulkImageSetQuerySchema,
  }),
  imageSetController.deleteImageSetBulk.bind(imageSetController),
);

router.delete(
  '/:id',
  verifyUserToken,
  checkUserPermission('/image-sets', 'can_delete'),
  validateRequest({
    params: imageSetIdParamsSchema,
  }),
  imageSetController.deleteImageSet.bind(imageSetController),
);

export default router;

