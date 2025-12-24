import { Router } from 'express';

import { DistributerController } from './distributer.controller';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';
import {
  distributerIdParamsSchema,
  createDistributerBodySchema,
  updateDistributerBodySchema,
} from './distributer.validator';

const router = Router();
const controller = new DistributerController();

router.get('/', verifyUserToken, controller.getAll);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({ params: distributerIdParamsSchema }),
  controller.getById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({ body: createDistributerBodySchema }),
  controller.create,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: distributerIdParamsSchema,
    body: updateDistributerBodySchema,
  }),
  controller.update,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({ params: distributerIdParamsSchema }),
  controller.delete,
);

export default router;



