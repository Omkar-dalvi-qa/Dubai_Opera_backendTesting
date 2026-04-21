import { Response, NextFunction } from 'express';
import { ScheduleTemplateService } from './schedule-template.service';
import { CreateScheduleTemplatePayload, MoveTemplateBlockPayload, CopyScheduleTemplatePayload } from './schedule-template.types';

type DeleteTemplateParams = { id: string };

const scheduleTemplateService = new ScheduleTemplateService();

export class ScheduleTemplateController {
  async getTemplates(req: any, res: Response, next: NextFunction): Promise<void> {
    try {
      const business_unit_id = Number(req.query.business_unit_id);
      const month = Number(req.query.month);
      const year = Number(req.query.year);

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

      const result = await scheduleTemplateService.getByBusinessUnitMonthYear(business_unit_id, month, year, instructorIds, courseIds);
      res.success(result, 'Schedule templates retrieved successfully');
    } catch (error: any) {
      if (error?.message === 'Business unit was not found') {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      next(error);
    }
  }

  async create(req: any, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: CreateScheduleTemplatePayload = {
        business_unit_id: Number(req.body.business_unit_id),
        month: Number(req.body.month),
        year: Number(req.body.year),
        slots: req.body.slots.map((s: any) => ({
          instructor_id: Number(s.instructor_id),
          start_time: s.start_time,
          end_time: s.end_time,
          schedule_type: s.schedule_type,
          instructor_role_id: s.instructor_role_id != null ? Number(s.instructor_role_id) : undefined,
        })),
      };
      const result = await scheduleTemplateService.createScheduleTemplate(payload);
      res.success(result, 'Schedule template created successfully');
    } catch (error: any) {
      if (error?.message === 'Business unit was not found') {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      if (
        error?.message === 'One or more instructors were not found or are not active' ||
        error?.message === 'Instructor role was not found or is not active' ||
        error?.message === 'Instructor role ID is required when schedule type is ROLE'
      ) {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
      next(error);
    }
  }

  async moveBlock(req: any, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: MoveTemplateBlockPayload = {
        old_block_id: Number(req.body.old_block_id),
        new_start_time: req.body.new_start_time,
        new_instructor_id: Number(req.body.new_instructor_id),
        interval: Number(req.body.interval),
        month: Number(req.body.month),
        year: Number(req.body.year),
      };
      const result = await scheduleTemplateService.moveBlock(payload);
      res.success(result, 'Template block moved successfully');
    } catch (error: any) {
      if (error?.message === 'Template was not found') {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      if (
        error?.message === 'Instructor was not found or is not active for this business unit' ||
        error?.message === 'This move would overlap with an existing block for this instructor'
      ) {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
      next(error);
    }
  }

  async deleteTemplate(req: any, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number((req.params as DeleteTemplateParams).id);
      await scheduleTemplateService.deleteTemplate(id);
      res.success(undefined, 'Template deleted successfully');
    } catch (error: any) {
      if (error?.message === 'Template was not found') {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      next(error);
    }
  }

  async copyFromPrevious(req: any, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: CopyScheduleTemplatePayload = {
        business_unit_id: Number(req.body.business_unit_id),
        month: Number(req.body.month),
        year: Number(req.body.year),
        move_block: req.body.move_block
          ? {
            old_block_id: Number(req.body.move_block.old_block_id),
            new_start_time: req.body.move_block.new_start_time,
            new_instructor_id: Number(req.body.move_block.new_instructor_id),
            interval: Number(req.body.move_block.interval),
          }
          : undefined,
      };
      const result = await scheduleTemplateService.copyFromPreviousMonth(payload);
      res.success(result, 'Schedule templates copied successfully');
    } catch (error: any) {
      next(error);
    }
  }
}
