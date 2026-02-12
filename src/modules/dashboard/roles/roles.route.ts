import { Router } from 'express';

import { RolesController } from './roles.controller';
import {
  createRoleBodySchema,
  getAllRolesQuerySchema,
  roleIdParamsSchema,
  updateRoleBodySchema,
  deleteBulkRoleQuerySchema,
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
  verifyUserToken,
  rolesController.getAllRoles,
);

router.get(
  '/:id',
  validateRequest({
    params: roleIdParamsSchema,
  }),
  verifyUserToken,
  rolesController.getRoleById,
);

router.post(
  '/',
  validateRequest({
    body: createRoleBodySchema,
  }),
  verifyUserToken,
  rolesController.createRole,
);

router.put(
  '/:id',
  validateRequest({
    params: roleIdParamsSchema,
    body: updateRoleBodySchema,
  }),
  verifyUserToken,
  rolesController.updateRole,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkRoleQuerySchema,
  }),
  rolesController.deleteRoleBulk,
);

router.delete(
  '/:id',
  validateRequest({
    params: roleIdParamsSchema,
  }),
  verifyUserToken,
  rolesController.deleteRole,
);

export default router;

