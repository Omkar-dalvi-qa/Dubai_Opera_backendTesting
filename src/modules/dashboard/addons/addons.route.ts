import { Router } from 'express';
import Joi from 'joi';

import { AddonController } from './addons.controller';
import {
  createAddonBodySchema,
  getAllAddonsQuerySchema,
  addonIdParamsSchema,
  updateAddonBodySchema,
  addonAvailabilityIdParamsSchema,
  createAddonAvailabilityBodySchema,
  updateAddonAvailabilityBodySchema,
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
  '/:id',
  verifyUserToken,
  validateRequest({
    params: addonIdParamsSchema,
  }),
  addonController.deleteAddon,
);

// Addon availability routes
router.get(
  '/:addonId/availabilities',
  verifyUserToken,
  validateRequest({
    params: Joi.object({
      addonId: Joi.number().integer().positive().required().messages({
        'number.base': 'addonId must be a number',
        'number.integer': 'addonId must be an integer',
        'number.positive': 'addonId must be positive',
        'any.required': 'addonId is required',
      }),
    }),
  }),
  addonController.getAllAddonAvailabilities,
);

router.get(
  '/availabilities/:id',
  verifyUserToken,
  validateRequest({
    params: addonAvailabilityIdParamsSchema,
  }),
  addonController.getAddonAvailabilityById,
);

router.post(
  '/availabilities',
  verifyUserToken,
  validateRequest({
    body: createAddonAvailabilityBodySchema,
  }),
  addonController.createAddonAvailability,
);

router.put(
  '/availabilities/:id',
  verifyUserToken,
  validateRequest({
    params: addonAvailabilityIdParamsSchema,
    body: updateAddonAvailabilityBodySchema,
  }),
  addonController.updateAddonAvailability,
);

router.delete(
  '/availabilities/:id',
  verifyUserToken,
  validateRequest({
    params: addonAvailabilityIdParamsSchema,
  }),
  addonController.deleteAddonAvailability,
);

export default router;

