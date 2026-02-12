import { Router } from 'express';

import { CountryController } from './countries.controller';
import {
  createCountryBodySchema,
  getAllCountriesQuerySchema,
  countryIdParamsSchema,
  updateCountryBodySchema,
  deleteBulkCountryQuerySchema,
} from './countries.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const countryController = new CountryController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllCountriesQuerySchema,
  }),
  countryController.getAllCountries,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: countryIdParamsSchema,
  }),
  countryController.getCountryById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createCountryBodySchema,
  }),
  countryController.createCountry,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: countryIdParamsSchema,
    body: updateCountryBodySchema,
  }),
  countryController.updateCountry,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkCountryQuerySchema,
  }),
  countryController.deleteCountryBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: countryIdParamsSchema,
  }),
  countryController.deleteCountry,
);

export default router;

