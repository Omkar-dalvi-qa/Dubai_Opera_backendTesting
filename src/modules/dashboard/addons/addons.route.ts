import { Router } from 'express';

import { AddonController } from './addons.controller';
import {
  createAddonBodySchema,
  getAllAddonsQuerySchema,
  addonIdParamsSchema,
  updateAddonBodySchema,
  deleteBulkAddonQuerySchema,
} from './addons.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const addonController = new AddonController();

const router = Router();

// Addon routes
router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllAddonsQuerySchema,
  }),
  addonController.getAllAddons,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: addonIdParamsSchema,
  }),
  addonController.getAddonById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createAddonBodySchema,
  }),
  addonController.createAddon,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: addonIdParamsSchema,
    body: updateAddonBodySchema,
  }),
  addonController.updateAddon,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkAddonQuerySchema,
  }),
  addonController.deleteAddonBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: addonIdParamsSchema,
  }),
  addonController.deleteAddon,
);

export default router;
