import { Request, Response, NextFunction } from 'express';
import { RoasterService } from './roaster.service';
import { CreateSchedulePayload, ReassignSchedulePayload } from './roaster.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const roasterService = new RoasterService();

export class RoasterController {
  async getScheduleDetails(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params['id']);
      const result = await roasterService.getScheduleDetails(id);
      if (!result) {
        res.status(404).json({ success: false, message: 'Schedule was not found' });
        return;
      }
      res.success(result, 'Schedule details retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scheduleId = Number(req.params['id']);
      const result = await roasterService.deleteSchedule(scheduleId);
      res.success(result, 'Schedule deleted successfully');
    } catch (error: any) {
      if (error?.message === 'Schedule was not found') {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      if (error?.message === 'Only ROLE schedules can be deleted') {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
      next(error);
    }
  }

  async getRoasterData(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { business_unit_id, instructor_ids } = req.query;
      const user = req.user;

      // Parse instructor_ids - can be comma-separated string or array
      // If empty or not provided, will fetch all instructors in the service
      let instructorIdsArray: number[] = [];
      if (instructor_ids) {
        if (typeof instructor_ids === 'string' && instructor_ids.trim() !== '') {
          instructorIdsArray = instructor_ids
            .split(',')
            .map(id => Number.parseInt(id.trim(), 10))
            .filter(id => !isNaN(id) && id > 0);
        } else if (Array.isArray(instructor_ids) && instructor_ids.length > 0) {
          instructorIdsArray = instructor_ids
            .map(id => Number.parseInt(String(id), 10))
            .filter(id => !isNaN(id) && id > 0);
        }
      }

      const result = await roasterService.getRoasterData(
        user,
        Number(business_unit_id),
        instructorIdsArray,
      );

      res.success(result, 'Roaster data retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async createSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: CreateSchedulePayload = {
        business_unit_id: Number(req.body.business_unit_id),
        instructor_id: Number(req.body.instructor_id),
        schedule_type: req.body.schedule_type,
        cells: (req.body.cells || []).map((cell: any) => ({
          date: String(cell.date),
          timeSlotId: Number(cell.timeSlotId),
        })),
        // ROLE specific fields
        role_id: req.body.role_id ? Number(req.body.role_id) : undefined,
        is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : undefined,
        // PRIVATE_SESSION specific fields
        course_id: req.body.course_id ? Number(req.body.course_id) : undefined,
        customer_name: req.body.customer_name ? String(req.body.customer_name) : undefined,
        email: req.body.email ? String(req.body.email) : undefined,
        phone: req.body.phone ? String(req.body.phone) : undefined,
        is_paid: req.body.is_paid !== undefined ? Boolean(req.body.is_paid) : undefined,
      };

      const result = await roasterService.createSchedule(payload);
      
      const message = payload.schedule_type === 'ROLE' 
        ? 'Role schedule created successfully'
        : 'Private session schedule created successfully';
      
      res.created(result, message);
    } catch (error) {
      next(error);
    }
  }

  async reassignSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: ReassignSchedulePayload = {
        business_unit_id: Number(req.body.business_unit_id),
        schedule_type: req.body.schedule_type,
        old_date: String(req.body.old_date),
        old_time_slot_id: Number(req.body.old_time_slot_id),
        old_instructor_id: Number(req.body.old_instructor_id),
        new_time_slot_id: Number(req.body.new_time_slot_id),
        new_instructor_id: Number(req.body.new_instructor_id),
        new_date: String(req.body.new_date),
        confirm_overwrite: req.body.confirm_overwrite === true,
      };

      const result = await roasterService.reassignSchedule(payload);
      const message = (result as { requires_confirmation?: boolean }).requires_confirmation
        ? 'Confirmation required'
        : 'Schedule reassigned successfully';
      res.success(result, message);
    } catch (error) {
      next(error);
    }
  }
}
