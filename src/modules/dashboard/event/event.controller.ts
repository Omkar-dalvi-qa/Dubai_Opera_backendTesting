import { Request, Response, NextFunction } from 'express';
import { EventService } from './event.service';

const eventService = new EventService();

export class EventController {
  async getSchedulerBlocks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const start_date = String(req.query['start_date'] ?? '');
      const end_date = String(req.query['end_date'] ?? '');
      const business_unit_id = Number(req.query['business_unit_id']);
      const screen_id = Number(req.query['screen_id']);

      const blocks = await eventService.getSchedulerBlocks(
        start_date,
        end_date,
        business_unit_id,
        screen_id,
      );
      res.success(blocks, 'Event schedule blocks fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
