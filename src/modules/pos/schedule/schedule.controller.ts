import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { NextFunction, Response } from 'express';
import { ScheduleService } from './schedule.service';

const scheduleService = new ScheduleService();

export class ScheduleController {
  async getAllSchedules(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { page, limit } = req.query;
      const schedules = await scheduleService.getAllSchedules(
        req.user,
        Number(page || 1),
        Number(limit || 30),
      );
      res.success(schedules, 'Schedules fetched successfully');
    } catch (error) {
      console.log('getAllSchedules error:', error);
      next(error);
    }
  }

  async getProductTimeSlots(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { product_id, class_id, type_id, date } = req.query;
      const productTimeSlots = await scheduleService.getProductTimeSlots(
        Number(product_id),
        Number(class_id),
        Number(type_id),
        new Date(date as string),
      );
      res.success(productTimeSlots, 'Product time slots fetched successfully');
    } catch (error) {
      console.log('getProductTimeSlots error:', error);
      next(error);
    }
  }
}
