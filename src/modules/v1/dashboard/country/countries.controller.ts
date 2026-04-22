import { Request, Response, NextFunction } from 'express';

import { CountryService } from './countries.service';
import { CreateCountryPayload, UpdateCountryPayload } from './countries.types';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const COUNTRY_LIST_CACHE_PREFIX = 'countries:list:';
const COUNTRY_DETAILS_CACHE_PREFIX = 'countries:detail:';

const countryService = new CountryService();

export class CountryController {
  async getAllCountries(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { data: result } = await getOrSetListCache<{ countries: any; total: number }>(
        COUNTRY_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () => countryService.getAllCountries(req.query),
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(result.countries.data, 'Countries fetched successfully');
      } else {
        const currentPage = Number(page) || 1;
        const currentLimit = Number(limit) || 10;
        res.paginated(
          result.countries,
          currentPage,
          currentLimit,
          Number(result.total),
          'Countries fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllCountries error:', error);
      next(error);
    }
  }

  async getCountryById(req: Request, res: Response, next: NextFunction) {
    const id = Number(req.params['id']);
    try {
      const { data: country } = await getOrSetDetailCache<Record<string, unknown>>(
        COUNTRY_DETAILS_CACHE_PREFIX,
        { id },
        () => countryService.getCountryById(id),
      );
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
      await setDetailAndInvalidateList(
        COUNTRY_DETAILS_CACHE_PREFIX,
        COUNTRY_LIST_CACHE_PREFIX,
        { id: country.id },
        country,
      );
      res.created(country, 'Country created successfully');
    } catch (error) {
      console.log('createCountry error:', error);
      next(error);
    }
  }

  async updateCountry(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params['id']);
      const countryData: UpdateCountryPayload = req.body;
      const country = await countryService.updateCountry(id, countryData);
      await setDetailAndInvalidateList(
        COUNTRY_DETAILS_CACHE_PREFIX,
        COUNTRY_LIST_CACHE_PREFIX,
        { id },
        country,
      );
      res.success(country, 'Country updated successfully');
    } catch (error) {
      console.log('updateCountry error:', error);
      next(error);
    }
  }

  async deleteCountry(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params['id']);
      const country = await countryService.deleteCountry(id);
      await deleteDetailAndInvalidateList(
        COUNTRY_DETAILS_CACHE_PREFIX,
        COUNTRY_LIST_CACHE_PREFIX,
        { id },
      );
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
      await deleteManyDetailsAndInvalidateList(
        COUNTRY_DETAILS_CACHE_PREFIX,
        COUNTRY_LIST_CACHE_PREFIX,
        ids.map((countryId) => ({ id: countryId })),
      );
      res.success(result, `Country(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteCountryBulk error:', error);
      next(error);
    }
  }
}
