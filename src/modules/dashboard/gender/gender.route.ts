import { Router } from 'express';

import { GenderController } from './gender.controller';
import {
  createGenderBodySchema,
  getAllGendersQuerySchema,
  genderIdParamsSchema,
  updateGenderBodySchema,
} from './gender.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const genderController = new GenderController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllGendersQuerySchema,
  }),
  genderController.getAllGenders,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: genderIdParamsSchema,
  }),
  genderController.getGenderById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createGenderBodySchema,
  }),
  genderController.createGender,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: genderIdParamsSchema,
    body: updateGenderBodySchema,
  }),
  genderController.updateGender,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: genderIdParamsSchema,
  }),
  genderController.deleteGender,
);

export default router;


