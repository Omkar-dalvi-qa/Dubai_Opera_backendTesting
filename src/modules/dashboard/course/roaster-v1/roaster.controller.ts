import { Response, NextFunction } from 'express';
import { RoasterService } from './roaster.service';
import { CreateSchedulePayload, MoveBlockPayload, CopyTemplateToDatePayload } from './roaster.types';

const roasterService = new RoasterService();

export class RoasterController {
  async getSchedules(req: any, res: Response, next: NextFunction): Promise<void> {
    try {
      const { business_unit_id, date } = req.query as { business_unit_id: string; date: string };
      let instructorIds: number[] | undefined;
      if (req.query.instructor_ids) {
        const ids = req.query.instructor_ids;
        if (Array.isArray(ids)) {
          instructorIds = ids.map(Number);
        } else {
          instructorIds = String(ids).split(',').map(Number);
        }
      }

      let courseIds: number[] | undefined;
      if (req.query.course_ids) {
        const ids = req.query.course_ids;
        if (Array.isArray(ids)) {
          courseIds = ids.map(Number);
        } else {
          courseIds = String(ids).split(',').map(Number);
        }
      }

      const result = await roasterService.getSchedulesByBusinessUnitAndDate(
        Number(business_unit_id),
        date,
        instructorIds,
        courseIds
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
        customer_country_code: req.body.customer_country_code,
        is_paid: req.body.is_paid,
      };
      const result = await roasterService.createSchedule(payload);
      res.success(result, 'Schedules created successfully');
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async deleteSchedule(req: any, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      const result = await roasterService.deleteSchedule(id);
      res.success(result, 'Schedule deleted successfully');
    } catch (error: any) {
      if (error?.message === 'Schedule was not found') {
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

  async moveBlock(req: any, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: MoveBlockPayload = {
        old_block_id: Number(req.body.old_block_id),
        new_start_time: req.body.new_start_time,
        new_instructor_id: Number(req.body.new_instructor_id),
        interval: Number(req.body.interval),
      };
      const result = await roasterService.moveBlock(payload);
      res.success(result, 'Block moved successfully');
    } catch (error: any) {
      if (error?.message === 'Block was not found') {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      if (error?.message === 'Instructor was not found or is not active for this business unit') {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
      if (error?.message === 'This move would overlap with an existing block for this instructor') {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
      next(error);
    }
  }

  async copyTemplateToDate(req: any, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: CopyTemplateToDatePayload = {
        business_unit_id: Number(req.body.business_unit_id),
        date: req.body.date,
      };
      const result = await roasterService.copyTemplateToDate(payload);
      res.success(result, 'Schedule template copied to date successfully');
    } catch (error: any) {
      if (error?.message === 'Business unit was not found') {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      next(error);
    }
  }
}
