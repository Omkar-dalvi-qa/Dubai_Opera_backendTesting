import { Router } from 'express';
import { UsersController } from './users.controller';
import { validateRequest } from '@/middleware/validateRequest';
import {
  getAllUsersQuerySchema,
  userIdParamsSchema,
  createUserBodySchema,
  updateUserBodySchema,
  updateBookmarkBodySchema,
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

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createUserBodySchema,
  }),
  usersController.createUser,
);

// Menu Bookmarks - Must be before /:id routes to avoid route conflicts
router.get(
  '/bookmarks',
  verifyUserToken,
  usersController.getBookmark,
);

router.put(
  '/bookmarks',
  verifyUserToken,
  validateRequest({
    body: updateBookmarkBodySchema,
  }),
  usersController.updateBookmark,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: userIdParamsSchema,
  }),
  usersController.getUserById,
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
