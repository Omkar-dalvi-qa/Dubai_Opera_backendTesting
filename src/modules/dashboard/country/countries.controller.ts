import { Request, Response, NextFunction } from 'express';

import { CountryService } from './countries.service';
import { CreateCountryPayload, UpdateCountryPayload } from './countries.types';

const countryService = new CountryService();

export class CountryController {
  async getAllCountries(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { countries, total } = await countryService.getAllCountries(req.query);

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(countries.data, 'Countries fetched successfully');
      } else {
        res.paginated(
          countries,
          Number(page),
          Number(limit),
          Number(total),
          'Countries fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllCountries error:', error);
      next(error);
    }
  }

  async getCountryById(req: Request, res: Response, next: NextFunction) {
    const { id } = req.params;
    try {
      const country = await countryService.getCountryById(Number(id));
      res.success(country, 'Country found successfully');
    } catch (error) {
      console.log('getCountryById error:', error);
      next(error);
    }
  }

  async createCountry(req: Request, res: Response, next: NextFunction) {
    try {
      const countryData: CreateCountryPayload = req.body;
      const country = await countryService.createCountry(countryData);
      res.created(country, 'Country created successfully');
    } catch (error) {
      console.log('createCountry error:', error);
      next(error);
    }
  }

  async updateCountry(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const countryData: UpdateCountryPayload = req.body;
      const country = await countryService.updateCountry(Number(id), countryData);
      res.success(country, 'Country updated successfully');
    } catch (error) {
      console.log('updateCountry error:', error);
      next(error);
    }
  }

  async deleteCountry(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const country = await countryService.deleteCountry(Number(id));
      res.success(country, 'Country deleted successfully');
    } catch (error) {
      console.log('deleteCountry error:', error);
      next(error);
    }
  }

  async deleteCountryBulk(req: Request, res: Response, next: NextFunction) {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('At least one valid country ID is required');
      }
      const result = await countryService.deleteCountryBulk(ids);
      res.success(result, `Country(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteCountryBulk error:', error);
      next(error);
    }
  }
}
