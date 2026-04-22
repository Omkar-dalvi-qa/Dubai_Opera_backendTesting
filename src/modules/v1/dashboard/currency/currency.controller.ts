import { Request, Response, NextFunction } from 'express';
import { CurrencyService } from './currency.service';
import { CurrencyPayload, UpdateCurrencyPayload } from './currency.types';
import { parseBoolean } from '@/utils/commonFunctions';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const currencyService = new CurrencyService();
const CURRENCY_LIST_CACHE_PREFIX = 'currencies:list:';
const CURRENCY_DETAILS_CACHE_PREFIX = 'currencies:detail:';

export class CurrencyController {
  async getAllCurrencies(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'created_at:desc', is_limited, is_active } = req.query;
      const { data: result } = await getOrSetListCache<{ currencies: any; total: number }>(
        CURRENCY_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () => currencyService.getAllCurrencies({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        is_active: parseBoolean(is_active),
      }),
      );

      if (is_all) {
        res.success(result.currencies.data, 'Currencies fetched successfully');
      } else {
        res.paginated(
          result.currencies,
          Number(page),
          Number(limit),
          Number(result.total),
          'Currencies fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllCurrencies error:', error);
      next(error);
    }
  }

  async getCurrencyById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { data: currency } = await getOrSetDetailCache<Record<string, unknown>>(
        CURRENCY_DETAILS_CACHE_PREFIX,
        { id },
        () => currencyService.getCurrencyById(Number(id)),
      );
      res.success(currency, 'Currency found successfully');
    } catch (error) {
      console.log('getCurrencyById error:', error);
      next(error);
    }
  }

  async createCurrency(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: CurrencyPayload = req.body;
      const currency = await currencyService.createCurrency(payload);
      await setDetailAndInvalidateList(
        CURRENCY_DETAILS_CACHE_PREFIX,
        CURRENCY_LIST_CACHE_PREFIX,
        { id: currency.id },
        currency,
      );
      res.created(currency, 'Currency created successfully');
    } catch (error) {
      console.log('createCurrency error:', error);
      next(error);
    }
  }

  async updateCurrency(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateCurrencyPayload = req.body;
      const currency = await currencyService.updateCurrency(Number(id), payload);
      await setDetailAndInvalidateList(CURRENCY_DETAILS_CACHE_PREFIX, CURRENCY_LIST_CACHE_PREFIX, { id }, currency);
      res.success(currency, 'Currency updated successfully');
    } catch (error) {
      console.log('updateCurrency error:', error);
      next(error);
    }
  }

  async deleteCurrency(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const currency = await currencyService.deleteCurrency(Number(id));
      await deleteDetailAndInvalidateList(CURRENCY_DETAILS_CACHE_PREFIX, CURRENCY_LIST_CACHE_PREFIX, { id });
      res.success(currency, 'Currency deleted successfully');
    } catch (error) {
      console.log('deleteCurrency error:', error);
      next(error);
    }
  }

  async deleteCurrencyBulk(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const result = await currencyService.deleteCurrencyBulk(ids);
      await deleteManyDetailsAndInvalidateList(
        CURRENCY_DETAILS_CACHE_PREFIX,
        CURRENCY_LIST_CACHE_PREFIX,
        ids.map((currencyId) => ({ id: currencyId })),
      );
      res.success(result, `Currency(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteCurrencyBulk error:', error);
      next(error);
    }
  }
}
