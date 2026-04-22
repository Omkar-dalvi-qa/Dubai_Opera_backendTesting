import { NextFunction, Response } from 'express';

import { EventSeriesService } from './event-series.service';
import { CreateEventSeriesPayload, UpdateEventSeriesPayload } from './event-series.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { parseBoolean } from '@/utils/commonFunctions';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const eventSeriesService = new EventSeriesService();
const EVENT_SERIES_LIST_CACHE_PREFIX = 'event-series:list:';
const EVENT_SERIES_DETAILS_CACHE_PREFIX = 'event-series:detail:';

export class EventSeriesController {
  async getAllEventSeries(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        business_unit_id,
        is_active,
      } = req.query;

      const queryPayload = {
          page: Number(page),
          limit: Number(limit),
          search: String(search),
          is_all: Boolean(is_all),
          sort: String(sort),
          is_limited: Boolean(is_limited),
          is_active: parseBoolean(is_active),
          business_unit_id: business_unit_id ? Number(business_unit_id) : null,
      };
      const { data: result } = await getOrSetListCache<{ eventSeries: any; total: number }>(
        EVENT_SERIES_LIST_CACHE_PREFIX,
        { ...queryPayload, user_id: req.user?.id },
        () => eventSeriesService.getAllEventSeries(queryPayload, req.user),
      );

      if (is_all) {
        res.success(result.eventSeries.data, 'Event series fetched successfully');
      } else {
        res.paginated(
          result.eventSeries,
          Number(page),
          Number(limit),
          Number(result.total),
          'Event series fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async getEventSeriesById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const { data: row } = await getOrSetDetailCache<Record<string, unknown>>(
        EVENT_SERIES_DETAILS_CACHE_PREFIX,
        { id, user_id: req.user?.id },
        () => eventSeriesService.getEventSeriesById(Number(id), req.user),
      );
      res.success(row, 'Event series found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createEventSeries(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: CreateEventSeriesPayload = req.body;
      const row = await eventSeriesService.createEventSeries(payload, req.user);
      await setDetailAndInvalidateList(
        EVENT_SERIES_DETAILS_CACHE_PREFIX,
        EVENT_SERIES_LIST_CACHE_PREFIX,
        { id: row.id, user_id: req.user?.id },
        row,
      );
      res.created(row, 'Event series created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateEventSeries(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateEventSeriesPayload = req.body;
      const row = await eventSeriesService.updateEventSeries(Number(id), payload, req.user);
      await setDetailAndInvalidateList(
        EVENT_SERIES_DETAILS_CACHE_PREFIX,
        EVENT_SERIES_LIST_CACHE_PREFIX,
        { id, user_id: req.user?.id },
        row,
      );
      res.success(row, 'Event series updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteEventSeries(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const result = await eventSeriesService.deleteEventSeries(Number(id), req.user);
      await deleteDetailAndInvalidateList(
        EVENT_SERIES_DETAILS_CACHE_PREFIX,
        EVENT_SERIES_LIST_CACHE_PREFIX,
        { id, user_id: req.user?.id },
      );
      res.success(result, 'Event series deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteEventSeriesBulk(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { ids } = req.query;
      const result = await eventSeriesService.deleteEventSeriesBulk(String(ids), req.user);
      await deleteManyDetailsAndInvalidateList(
        EVENT_SERIES_DETAILS_CACHE_PREFIX,
        EVENT_SERIES_LIST_CACHE_PREFIX,
        [],
      );
      res.success(result, 'Event series deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}
