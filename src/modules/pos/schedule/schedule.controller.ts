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

      const productId = Number(product_id);
      const classId = Number(class_id);
      const typeId = Number(type_id);
      const dateValue = String(date ?? '');
      const parsedDateMs = Date.parse(dateValue);

      if (
        !Number.isFinite(productId) ||
        !Number.isFinite(classId) ||
        !Number.isFinite(typeId) ||
        Number.isNaN(parsedDateMs)
      ) {
        throw new Error('Invalid query params: product_id, class_id, type_id, date');
      }

      const result = await scheduleService.getProductTimeSlots(
        productId,
        classId,
        typeId,
        new Date(parsedDateMs),
      );
      res.success(result, 'Product time slots fetched successfully');
    } catch (error) {
      console.log('getProductTimeSlots error:', error);
      next(error);
    }
  }
}
