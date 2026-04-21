import { Router } from 'express';
import { CurrencyController } from './currency.controller';
import {
  createCurrencyBodySchema,
  getAllCurrenciesQuerySchema,
  currencyIdParamsSchema,
  updateCurrencyBodySchema,
  deleteBulkCurrencyQuerySchema,
} from './currency.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const currencyController = new CurrencyController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllCurrenciesQuerySchema,
  }),
  currencyController.getAllCurrencies.bind(currencyController),
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: currencyIdParamsSchema,
  }),
  currencyController.getCurrencyById.bind(currencyController),
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createCurrencyBodySchema,
  }),
  currencyController.createCurrency.bind(currencyController),
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: currencyIdParamsSchema,
    body: updateCurrencyBodySchema,
  }),
  currencyController.updateCurrency.bind(currencyController),
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkCurrencyQuerySchema,
  }),
  currencyController.deleteCurrencyBulk.bind(currencyController),
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: currencyIdParamsSchema,
  }),
  currencyController.deleteCurrency.bind(currencyController),
);

export default router;

