import { Router } from 'express';

import { CountryController } from './countries.controller';
import {
  createCountryBodySchema,
  getAllCountriesQuerySchema,
  countryIdParamsSchema,
  updateCountryBodySchema,
} from './countries.validator';
import { validateRequest } from '@/middleware/validateRequest';

const countryController = new CountryController();

const router = Router();

router.get(
  '/',
  validateRequest({
    query: getAllCountriesQuerySchema,
  }),
  countryController.getAllCountries,
);

router.get(
  '/:id',
  validateRequest({
    params: countryIdParamsSchema,
  }),
  countryController.getCountryById,
);

router.post(
  '/',
  validateRequest({
    body: createCountryBodySchema,
  }),
  countryController.createCountry,
);

router.put(
  '/:id',
  validateRequest({
    params: countryIdParamsSchema,
    body: updateCountryBodySchema,
  }),
  countryController.updateCountry,
);

router.delete(
  '/:id',
  validateRequest({
    params: countryIdParamsSchema,
  }),
  countryController.deleteCountry,
);

export default router;

