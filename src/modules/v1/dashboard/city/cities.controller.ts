import { Request, Response, NextFunction } from 'express';

import { CityService } from './cities.service';
import { CreateCityPayload, UpdateCityPayload } from './cities.types';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const cityService = new CityService();
const CITY_LIST_CACHE_PREFIX = 'cities:list:';
const CITY_DETAILS_CACHE_PREFIX = 'cities:detail:';

export class CityController {
  async getAllCities(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { data: result } = await getOrSetListCache<{ cities: any; total: number }>(
        CITY_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () => cityService.getAllCities(req.query),
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(result.cities.data, 'Cities fetched successfully');
      } else {
        res.paginated(
          result.cities,
          Number(page),
          Number(limit),
          Number(result.total),
          'Cities fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllCities error:', error);
      next(error);
    }
  }

  async getCityById(req: Request, res: Response, next: NextFunction) {
    const { id } = req.params;
    try {
      const { data: city } = await getOrSetDetailCache<Record<string, unknown>>(
        CITY_DETAILS_CACHE_PREFIX,
        { id },
        () => cityService.getCityById(Number(id)),
      );
      res.success(city, 'City found successfully');
    } catch (error) {
      console.log('getCityById error:', error);
      next(error);
    }
  }

  async createCity(req: Request, res: Response, next: NextFunction) {
    try {
      const cityData: CreateCityPayload = req.body;
      const city = await cityService.createCity(cityData);
      await setDetailAndInvalidateList(
        CITY_DETAILS_CACHE_PREFIX,
        CITY_LIST_CACHE_PREFIX,
        { id: city.id },
        city,
      );
      res.created(city, 'City created successfully');
    } catch (error) {
      console.log('createCity error:', error);
      next(error);
    }
  }

  async updateCity(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const cityData: UpdateCityPayload = req.body;
      const city = await cityService.updateCity(Number(id), cityData);
      await setDetailAndInvalidateList(CITY_DETAILS_CACHE_PREFIX, CITY_LIST_CACHE_PREFIX, { id }, city);
      res.success(city, 'City updated successfully');
    } catch (error) {
      console.log('updateCity error:', error);
      next(error);
    }
  }

  async deleteCity(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const city = await cityService.deleteCity(Number(id));
      await deleteDetailAndInvalidateList(CITY_DETAILS_CACHE_PREFIX, CITY_LIST_CACHE_PREFIX, { id });
      res.success(city, 'City deleted successfully');
    } catch (error) {
      console.log('deleteCity error:', error);
      next(error);
    }
  }

  async deleteCityBulk(req: Request, res: Response, next: NextFunction) {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('At least one valid city ID is required');
      }
      const result = await cityService.deleteCityBulk(ids);
      await deleteManyDetailsAndInvalidateList(
        CITY_DETAILS_CACHE_PREFIX,
        CITY_LIST_CACHE_PREFIX,
        ids.map((cityId) => ({ id: cityId })),
      );
      res.success(result, `City(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteCityBulk error:', error);
      next(error);
    }
  }
}
