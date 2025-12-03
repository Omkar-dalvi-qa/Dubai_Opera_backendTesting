import { Response } from 'express';

import { SchedulerService } from './scheduler.service';
import { CreateSchedulePayload, GetSchedulesQuery } from './scheduler.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const schedulerService = new SchedulerService();

export class SchedulerController {
  async getSchedules(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const query: GetSchedulesQuery = req.query as any;
      const schedules = await schedulerService.getSchedules(query);
      res.success(schedules, 'Schedules fetched successfully');
    } catch (error) {
      console.log('getSchedules error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getProductTimeSlots(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { productId } = req.params;
    try {
      const timeSlots = await schedulerService.getProductTimeSlots(String(productId));
      res.success(timeSlots, 'Product time slots fetched successfully');
    } catch (error) {
      console.log('getProductTimeSlots error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createSchedule(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const scheduleData: CreateSchedulePayload = req.body;
      const result = await schedulerService.createSchedule(scheduleData);
      res.created(result, 'Schedules created successfully');
    } catch (error) {
      console.log('createSchedule error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
