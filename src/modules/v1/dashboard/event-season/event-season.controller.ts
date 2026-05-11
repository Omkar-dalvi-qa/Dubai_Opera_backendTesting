import { NextFunction, Response } from 'express';
import { EventSeasonService } from './event-season.service';
import {
  CreateEventSeasonPayload,
  // GetAllEventSeasonParams,
  UpdateEventSeasonPayload,
} from './event-season.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const eventSeasonService = new EventSeasonService();
const EVENT_SEASON_LIST_CACHE_PREFIX = 'event_seasons:list:';
const EVENT_SEASON_DETAILS_CACHE_PREFIX = 'event_seasons:detail:';

export class EventSeasonController {
  async getAllEventSeasons(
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
        is_active,
      } = req.query;

      const { data: result } = await getOrSetListCache<{ eventSeasons: any; total: number }>(
        EVENT_SEASON_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () =>
          eventSeasonService.getAllEventSeasons({
            page: Number(page),
            limit: Number(limit),
            search: String(search || ''),
            is_all: String(is_all) === 'true',
            sort: String(sort),
            is_limited: String(is_limited) === 'true',
            is_active: is_active !== undefined ? String(is_active) === 'true' : undefined,
          }),
      );

      if (String(is_all) === 'true') {
        res.success(result.eventSeasons.data, 'Event seasons fetched successfully');
      } else {
        res.paginated(
          result.eventSeasons,
          Number(page),
          Number(limit),
          Number(result.total),
          'Event seasons fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async getEventSeasonById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const { data: row } = await getOrSetDetailCache<Record<string, unknown>>(
        EVENT_SEASON_DETAILS_CACHE_PREFIX,
        { id },
        () => eventSeasonService.getEventSeasonById(Number(id)),
      );
      res.success(row, 'Event season found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createEventSeason(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: CreateEventSeasonPayload = req.body;
      const row = await eventSeasonService.createEventSeason(payload);
      await setDetailAndInvalidateList(
        EVENT_SEASON_DETAILS_CACHE_PREFIX,
        EVENT_SEASON_LIST_CACHE_PREFIX,
        { id: row.id },
        row,
      );
      res.created(row, 'Event season created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateEventSeason(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateEventSeasonPayload = req.body;
      const row = await eventSeasonService.updateEventSeason(Number(id), payload);
      await setDetailAndInvalidateList(
        EVENT_SEASON_DETAILS_CACHE_PREFIX,
        EVENT_SEASON_LIST_CACHE_PREFIX,
        { id: Number(id) },
        row,
      );
      res.success(row, 'Event season updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteEventSeason(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const result = await eventSeasonService.deleteEventSeason(Number(id));
      await deleteDetailAndInvalidateList(
        EVENT_SEASON_DETAILS_CACHE_PREFIX,
        EVENT_SEASON_LIST_CACHE_PREFIX,
        { id: Number(id) },
      );
      res.success(result, 'Event season deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteEventSeasonBulk(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const result = await eventSeasonService.deleteEventSeasonBulk(idsParam);
      const ids = idsParam.split(',').map(id => ({ id: Number(id.trim()) }));
      await deleteManyDetailsAndInvalidateList(
        EVENT_SEASON_DETAILS_CACHE_PREFIX,
        EVENT_SEASON_LIST_CACHE_PREFIX,
        ids,
      );
      res.success(result, 'Event seasons deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}
