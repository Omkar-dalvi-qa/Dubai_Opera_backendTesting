import { Router } from 'express';

import { OrganizationsController } from './organizations.controller';
import {
  createOrganizationBodySchema,
  getAllOrganizationsQuerySchema,
  organizationIdParamsSchema,
  updateOrganizationBodySchema,
} from './organizations.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const organizationsController = new OrganizationsController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllOrganizationsQuerySchema,
  }),
  organizationsController.getAllOrganizations,
);

/** Must be registered before `/:id` so "scheduler-mode" is not parsed as an id. */
router.get(
  '/scheduler-mode',
  verifyUserToken,
  organizationsController.getSchedulerMode,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: organizationIdParamsSchema,
  }),
  organizationsController.getOrganizationById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createOrganizationBodySchema,
  }),
  organizationsController.createOrganization,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: organizationIdParamsSchema,
    body: updateOrganizationBodySchema,
  }),
  organizationsController.updateOrganization,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: organizationIdParamsSchema,
  }),
  organizationsController.deleteOrganization,
);

export default router;

