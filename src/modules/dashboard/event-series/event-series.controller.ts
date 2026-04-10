import { NextFunction, Response } from 'express';

import { EventSeriesService } from './event-series.service';
import { CreateEventSeriesPayload, UpdateEventSeriesPayload } from './event-series.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { parseBoolean } from '@/utils/commonFunctions';

const eventSeriesService = new EventSeriesService();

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

      const { eventSeries, total } = await eventSeriesService.getAllEventSeries(
        {
          page: Number(page),
          limit: Number(limit),
          search: String(search),
          is_all: Boolean(is_all),
          sort: String(sort),
          is_limited: Boolean(is_limited),
          is_active: parseBoolean(is_active),
          business_unit_id: business_unit_id ? Number(business_unit_id) : null,
        },
        req.user,
      );

      if (is_all) {
        res.success(eventSeries.data, 'Event series fetched successfully');
      } else {
        res.paginated(
          eventSeries,
          Number(page),
          Number(limit),
          Number(total),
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
      const row = await eventSeriesService.getEventSeriesById(Number(id), req.user);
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
      res.success(result, 'Event series deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}
