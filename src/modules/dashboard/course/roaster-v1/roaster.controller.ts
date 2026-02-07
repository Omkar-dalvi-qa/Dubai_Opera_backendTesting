import { Response, NextFunction } from 'express';
import { RoasterService } from './roaster.service';
import { CreateSchedulePayload } from './roaster.types';

const roasterService = new RoasterService();

export class RoasterController {
  async getSchedules(req: any, res: Response, next: NextFunction): Promise<void> {
    try {
      const { business_unit_id, date } = req.query as { business_unit_id: string; date: string };
      const result = await roasterService.getSchedulesByBusinessUnitAndDate(
        Number(business_unit_id),
        date,
      );
      res.success(result, 'Schedules retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async createSchedule(req: any, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: CreateSchedulePayload = {
        business_unit_id: Number(req.body.business_unit_id),
        date: req.body.date,
        schedule_type: req.body.schedule_type,
        slots: req.body.slots.map((s: any) => ({
          instructor_id: Number(s.instructor_id),
          start_time: s.start_time,
          end_time: s.end_time,
        })),
        instructor_role_id: req.body.instructor_role_id != null ? Number(req.body.instructor_role_id) : undefined,
        course_id: req.body.course_id != null ? Number(req.body.course_id) : undefined,
        customer_name: req.body.customer_name,
        customer_email: req.body.customer_email,
        customer_phone: req.body.customer_phone,
        is_paid: req.body.is_paid,
      };
      const result = await roasterService.createSchedule(payload);
      res.success(result, 'Schedules created successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteSchedule(req: any, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      const result = await roasterService.deleteSchedule(id);
      res.success(result, 'Schedule deleted successfully');
    } catch (error: any) {
      if (error?.message === 'Schedule not found') {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      if (error?.message === 'Only BREAK and ROLE schedules can be deleted') {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
      next(error);
    }
  }
}
