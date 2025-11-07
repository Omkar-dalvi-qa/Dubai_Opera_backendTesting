import { Router } from 'express';
import { UsersController } from './users.controller';
import { validateRequest } from '@/middleware/validateRequest';
import {
  getAllUsersQuerySchema,
  userIdParamsSchema,
  createUserBodySchema,
  updateUserBodySchema,
} from './users.validator';

const usersController = new UsersController();

const router = Router();

router.get(
  '/',
  validateRequest({
    query: getAllUsersQuerySchema,
  }),
  usersController.getAllUsers,
);
router.get(
  '/:id',
  validateRequest({
    params: userIdParamsSchema,
  }),
  usersController.getUserById,
);
router.post(
  '/',
  validateRequest({
    body: createUserBodySchema,
  }),
  usersController.createUser,
);
router.put(
  '/:id',
  validateRequest({
    params: userIdParamsSchema,
    body: updateUserBodySchema,
  }),
  usersController.updateUser,
);
router.delete(
  '/:id',
  validateRequest({
    params: userIdParamsSchema,
  }),
  usersController.deleteUser,
);

export default router;
