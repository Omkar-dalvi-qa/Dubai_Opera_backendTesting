import { Request, Response, NextFunction } from 'express';

import { EventPartnersService } from './event-partners.service';
import { CreateEventPartnerPayload, UpdateEventPartnerPayload } from './event-partners.types';

const eventPartnersService = new EventPartnersService();

export class EventPartnersController {
  async getAllEventPartners(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { eventPartners, total } = await eventPartnersService.getAllEventPartners(
        req.query as Record<string, unknown>,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(eventPartners.data, 'Event partners fetched successfully');
      } else {
        res.paginated(
          eventPartners,
          Number(page),
          Number(limit),
          Number(total),
          'Event partners fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async getEventPartnerById(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { id } = req.params;
    try {
      const row = await eventPartnersService.getEventPartnerById(Number(id));
      res.success(row, 'Event partner found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createEventPartner(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: CreateEventPartnerPayload = req.body;
      const row = await eventPartnersService.createEventPartner(payload);
      res.created(row, 'Event partner created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateEventPartner(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateEventPartnerPayload = req.body;
      const row = await eventPartnersService.updateEventPartner(Number(id), payload);
      res.success(row, 'Event partner updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteEventPartner(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const row = await eventPartnersService.deleteEventPartner(Number(id));
      res.success(row, 'Event partner deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteEventPartnersBulk(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map(s => parseInt(s.trim(), 10))
        .filter(n => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('At least one valid ID is required');
      }
      const result = await eventPartnersService.deleteEventPartnersBulk(ids);
      res.success(result, `Event partners deleted successfully (${result.count} deleted)`);
    } catch (error) {
      next(error);
    }
  }
}
