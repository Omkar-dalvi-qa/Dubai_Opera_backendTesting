import { Router } from 'express';

import { CityController } from './cities.controller';
import {
  createCityBodySchema,
  getAllCitiesQuerySchema,
  cityIdParamsSchema,
  updateCityBodySchema,
  deleteBulkCityQuerySchema,
} from './cities.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const cityController = new CityController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllCitiesQuerySchema,
  }),
  cityController.getAllCities,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: cityIdParamsSchema,
  }),
  cityController.getCityById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createCityBodySchema,
  }),
  cityController.createCity,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: cityIdParamsSchema,
    body: updateCityBodySchema,
  }),
  cityController.updateCity,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkCityQuerySchema,
  }),
  cityController.deleteCityBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: cityIdParamsSchema,
  }),
  cityController.deleteCity,
);

export default router;

