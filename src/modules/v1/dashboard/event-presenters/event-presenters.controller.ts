import { Request, Response, NextFunction } from 'express';

import { EventPresentersService } from './event-presenters.service';
import {
  CreateEventPresenterPayload,
  UpdateEventPresenterPayload,
} from './event-presenters.types';

const eventPresentersService = new EventPresentersService();

export class EventPresentersController {
  async getAllEventPresenters(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { eventPresenters, total } = await eventPresentersService.getAllEventPresenters(
        req.query as Record<string, unknown>,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(eventPresenters.data, 'Event presenters fetched successfully');
      } else {
        res.paginated(
          eventPresenters,
          Number(page),
          Number(limit),
          Number(total),
          'Event presenters fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async getEventPresenterById(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { id } = req.params;
    try {
      const row = await eventPresentersService.getEventPresenterById(Number(id));
      res.success(row, 'Event presenter found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createEventPresenter(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: CreateEventPresenterPayload = req.body;
      const row = await eventPresentersService.createEventPresenter(payload);
      res.created(row, 'Event presenter created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateEventPresenter(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateEventPresenterPayload = req.body;
      const row = await eventPresentersService.updateEventPresenter(Number(id), payload);
      res.success(row, 'Event presenter updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteEventPresenter(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const row = await eventPresentersService.deleteEventPresenter(Number(id));
      res.success(row, 'Event presenter deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteEventPresentersBulk(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map(s => parseInt(s.trim(), 10))
        .filter(n => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('At least one valid ID is required');
      }
      const result = await eventPresentersService.deleteEventPresentersBulk(ids);
      res.success(result, `Event presenters deleted successfully (${result.count} deleted)`);
    } catch (error) {
      next(error);
    }
  }
}
