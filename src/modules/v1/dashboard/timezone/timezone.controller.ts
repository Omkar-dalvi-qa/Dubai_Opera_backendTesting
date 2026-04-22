import { Request, Response, NextFunction } from 'express';

import { TimezoneService } from './timezone.service';
import { CreateTimezonePayload, UpdateTimezonePayload } from './timezone.types';
import {
  deleteDetailAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const timezoneService = new TimezoneService();
const TIMEZONE_LIST_CACHE_PREFIX = 'timezones:list:';
const TIMEZONE_DETAILS_CACHE_PREFIX = 'timezones:detail:';

export class TimezoneController {
  async getAllTimezones(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { data: result } = await getOrSetListCache<{ timezones: any; total: number }>(
        TIMEZONE_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () => timezoneService.getAllTimezones(req.query),
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(result.timezones.data, 'Timezones fetched successfully');
      } else {
        res.paginated(
          result.timezones,
          Number(page),
          Number(limit),
          Number(result.total),
          'Timezones fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllTimezones error:', error);
      next(error);
    }
  }

  async getTimezoneById(req: Request, res: Response, next: NextFunction) {
    const { id } = req.params;
    try {
      const { data: timezone } = await getOrSetDetailCache<Record<string, unknown>>(
        TIMEZONE_DETAILS_CACHE_PREFIX,
        { id },
        () => timezoneService.getTimezoneById(Number(id)),
      );
      res.success(timezone, 'Timezone found successfully');
    } catch (error) {
      console.log('getTimezoneById error:', error);
      next(error);
    }
  }

  async createTimezone(req: Request, res: Response, next: NextFunction) {
    try {
      const timezoneData: CreateTimezonePayload = req.body;
      const timezone = await timezoneService.createTimezone(timezoneData);
      await setDetailAndInvalidateList(
        TIMEZONE_DETAILS_CACHE_PREFIX,
        TIMEZONE_LIST_CACHE_PREFIX,
        { id: timezone.id },
        timezone,
      );
      res.created(timezone, 'Timezone created successfully');
    } catch (error) {
      console.log('createTimezone error:', error);
      next(error);
    }
  }

  async updateTimezone(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const timezoneData: UpdateTimezonePayload = req.body;
      const timezone = await timezoneService.updateTimezone(Number(id), timezoneData);
      await setDetailAndInvalidateList(TIMEZONE_DETAILS_CACHE_PREFIX, TIMEZONE_LIST_CACHE_PREFIX, { id }, timezone);
      res.success(timezone, 'Timezone updated successfully');
    } catch (error) {
      console.log('updateTimezone error:', error);
      next(error);
    }
  }

  async deleteTimezone(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const timezone = await timezoneService.deleteTimezone(Number(id));
      await deleteDetailAndInvalidateList(TIMEZONE_DETAILS_CACHE_PREFIX, TIMEZONE_LIST_CACHE_PREFIX, { id });
      res.success(timezone, 'Timezone deleted successfully');
    } catch (error) {
      console.log('deleteTimezone error:', error);
      next(error);
    }
  }
}
