import { Router } from 'express';

import { OrganizationsController } from './organizations.controller';
import {
  createOrganizationBodySchema,
  getAllOrganizationsQuerySchema,
  organizationIdParamsSchema,
  updateOrganizationBodySchema,
} from './organizations.validator';
import { validateRequest } from '@/middleware/validateRequest';

const organizationsController = new OrganizationsController();

const router = Router();

router.get(
  '/',
  validateRequest({
    query: getAllOrganizationsQuerySchema,
  }),
  organizationsController.getAllOrganizations,
);

router.get(
  '/:id',
  validateRequest({
    params: organizationIdParamsSchema,
  }),
  organizationsController.getOrganizationById,
);

router.post(
  '/',
  validateRequest({
    body: createOrganizationBodySchema,
  }),
  organizationsController.createOrganization,
);

router.put(
  '/:id',
  validateRequest({
    params: organizationIdParamsSchema,
    body: updateOrganizationBodySchema,
  }),
  organizationsController.updateOrganization,
);

router.delete(
  '/:id',
  validateRequest({
    params: organizationIdParamsSchema,
  }),
  organizationsController.deleteOrganization,
);

export default router;

