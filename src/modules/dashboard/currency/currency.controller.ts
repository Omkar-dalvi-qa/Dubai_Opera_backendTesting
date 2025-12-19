import { Request, Response } from 'express';
import { CurrencyService } from './currency.service';
import { CurrencyPayload, UpdateCurrencyPayload } from './currency.types';

const currencyService = new CurrencyService();

export class CurrencyController {
  async getAllCurrencies(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
      } = req.query;

      const { currencies, total } = await currencyService.getAllCurrencies({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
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
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getCurrencyById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const currency = await currencyService.getCurrencyById(Number(id));
      res.success(currency, 'Currency found successfully');
    } catch (error) {
      console.log('getCurrencyById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createCurrency(req: Request, res: Response): Promise<void> {
    try {
      const payload: CurrencyPayload = req.body;
      const currency = await currencyService.createCurrency(payload);
      res.created(currency, 'Currency created successfully');
    } catch (error) {
      console.log('createCurrency error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateCurrency(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateCurrencyPayload = req.body;
      const currency = await currencyService.updateCurrency(Number(id), payload);
      res.success(currency, 'Currency updated successfully');
    } catch (error) {
      console.log('updateCurrency error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteCurrency(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const currency = await currencyService.deleteCurrency(Number(id));
      res.success(currency, 'Currency deleted successfully');
    } catch (error) {
      console.log('deleteCurrency error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

