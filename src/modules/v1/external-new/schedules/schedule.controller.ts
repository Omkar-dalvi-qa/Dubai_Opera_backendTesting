import { NextFunction, Request, Response } from 'express';
import { ScheduleService } from './schedule.service';

const scheduleService = new ScheduleService();

export class ScheduleController {
  async getHealth(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await scheduleService.getHealth();
      res.success(data, 'Schedule external module is healthy');
    } catch (error) {
      next(error);
    }
  }
}
