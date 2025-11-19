import { Router } from 'express';

import { RolesController } from './roles.controller';
import {
  createRoleBodySchema,
  getAllRolesQuerySchema,
  roleIdParamsSchema,
  updateRoleBodySchema,
} from './roles.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const rolesController = new RolesController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllRolesQuerySchema,
  }),
  rolesController.getAllRoles,
);

router.get(
  '/:id',
  validateRequest({
    params: roleIdParamsSchema,
  }),
  rolesController.getRoleById,
);

router.post(
  '/',
  validateRequest({
    body: createRoleBodySchema,
  }),
  rolesController.createRole,
);

router.put(
  '/:id',
  validateRequest({
    params: roleIdParamsSchema,
    body: updateRoleBodySchema,
  }),
  rolesController.updateRole,
);

router.delete(
  '/:id',
  validateRequest({
    params: roleIdParamsSchema,
  }),
  rolesController.deleteRole,
);

export default router;

