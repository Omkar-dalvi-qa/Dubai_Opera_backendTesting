import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { EventSchedulerService } from './event-scheduler.service';

const eventSchedulerService = new EventSchedulerService();

export class EventSchedulerController {
  async getEvents(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const business_unit_id = Number(req.query['business_unit_id']);
      const events = await eventSchedulerService.getEventProductsForScheduler(
        business_unit_id,
        req.user,
      );
      res.success(events, 'Event scheduler events fetched successfully');
    } catch (error) {
      console.log('getEvents (event-scheduler) error:', error);
      next(error);
    }
  }
}
