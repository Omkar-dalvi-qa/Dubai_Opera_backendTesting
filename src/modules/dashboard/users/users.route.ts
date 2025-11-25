import { Router } from 'express';
import { UsersController } from './users.controller';
import { validateRequest } from '@/middleware/validateRequest';
import {
  getAllUsersQuerySchema,
  userIdParamsSchema,
  createUserBodySchema,
  updateUserBodySchema,
} from './users.validator';
import { verifyUserToken } from '@/middleware/authmiddleware';

const usersController = new UsersController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllUsersQuerySchema,
  }),
  usersController.getAllUsers,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: userIdParamsSchema,
  }),
  usersController.getUserById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createUserBodySchema,
  }),
  usersController.createUser,
);
router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: userIdParamsSchema,
    body: updateUserBodySchema,
  }),
  usersController.updateUser,
);
router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: userIdParamsSchema,
  }),
  usersController.deleteUser,
);

export default router;
