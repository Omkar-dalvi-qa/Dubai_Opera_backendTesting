import { Request, Response, NextFunction } from 'express';
import { CurrencyService } from './currency.service';
import { CurrencyPayload, UpdateCurrencyPayload } from './currency.types';
import { parseBoolean } from '@/utils/commonFunctions';

const currencyService = new CurrencyService();

export class CurrencyController {
  async getAllCurrencies(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'created_at:desc', is_limited, is_active } = req.query;

      const { currencies, total } = await currencyService.getAllCurrencies({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        is_active: parseBoolean(is_active),
      });

      if (is_all) {
        res.success(currencies.data, 'Currencies fetched successfully');
      } else {
        res.paginated(
          currencies,
          Number(page),
          Number(limit),
          Number(total),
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
      const currency = await currencyService.getCurrencyById(Number(id));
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
      res.success(result, `Currency(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteCurrencyBulk error:', error);
      next(error);
    }
  }
}
