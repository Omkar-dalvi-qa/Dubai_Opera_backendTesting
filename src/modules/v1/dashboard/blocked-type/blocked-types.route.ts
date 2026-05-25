import { Router } from 'express';

import { BlockedTypeController } from './blocked-types.controller';
import {
  blockedTypeIdParamsSchema,
  createBlockedTypeBodySchema,
  getAllBlockedTypesQuerySchema,
  updateBlockedTypeBodySchema,
  deleteBulkBlockedTypeQuerySchema,
} from './blocked-types.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const controller = new BlockedTypeController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({ query: getAllBlockedTypesQuerySchema }),
  controller.getAllBlockedTypes.bind(controller),
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({ params: blockedTypeIdParamsSchema }),
  controller.getBlockedTypeById.bind(controller),
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({ body: createBlockedTypeBodySchema }),
  controller.createBlockedType.bind(controller),
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: blockedTypeIdParamsSchema,
    body: updateBlockedTypeBodySchema,
  }),
  controller.updateBlockedType.bind(controller),
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({ query: deleteBulkBlockedTypeQuerySchema }),
  controller.deleteBlockedTypeBulk.bind(controller),
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({ params: blockedTypeIdParamsSchema }),
  controller.deleteBlockedType.bind(controller),
);

export default router;
