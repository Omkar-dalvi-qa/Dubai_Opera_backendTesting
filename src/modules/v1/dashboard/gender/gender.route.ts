import { Router } from 'express';
import { GenderController } from './gender.controller';
import {
  createGenderBodySchema,
  genderIdParamsSchema,
  getAllGendersQuerySchema,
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
  genderController.getAllGenders.bind(genderController),
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: genderIdParamsSchema,
  }),
  genderController.getGenderById.bind(genderController),
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createGenderBodySchema,
  }),
  genderController.createGender.bind(genderController),
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: genderIdParamsSchema,
    body: updateGenderBodySchema,
  }),
  genderController.updateGender.bind(genderController),
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: genderIdParamsSchema,
  }),
  genderController.deleteGender.bind(genderController),
);

export default router;
