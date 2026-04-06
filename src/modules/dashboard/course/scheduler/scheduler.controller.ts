import { Request, Response, NextFunction } from 'express';


import { SchedulerService } from './scheduler.service';
import {
    CreateSchedulesPayload,
    DeleteSchedulesPayload,
    getAllSchedulesPayload,
    MoveSchedulePayload,
    UpdateSchedulePayload,
} from './scheduler.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const schedulerService = new SchedulerService();

export class SchedulerController {
    async createSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { business_unit_id, course_id, cells, block } = req.body;

            const scheduleData: CreateSchedulesPayload = {
                business_unit_id: Number(business_unit_id),
                course_id: Number(course_id),
                cells: (cells || []).map((cell: any) => ({
                    time_slot_id: Number(cell.time_slot_id),
                    instructor_id: Number(cell.instructor_id),
                })),
                block: {
                    ...block,
                    course_id: block?.course_id ? Number(block.course_id) : undefined,
                    role_id: block?.role_id ? Number(block.role_id) : undefined,
                    is_active: block?.is_active ?? true,
                    days_of_week: Array.isArray(block?.days_of_week)
                        ? block.days_of_week.map((day: any) => Number(day))
                        : block?.days_of_week,
                },
            };

            const result = await schedulerService.createSchedule(scheduleData);
            res.created(result, 'Schedules created successfully');
        } catch (error) {
            next(error);
        }
    }

    async getAllBusinessUnits(_req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const business_units = await schedulerService.getAllBusinessUnits();
            res.success(business_units, 'Business units fetched successfully');
        } catch (error) {
            next(error);
        }
    }

    async getEventBusinessUnits(_req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const business_units = await schedulerService.getEventBusinessUnits();
            res.success(business_units, 'Business units fetched successfully');
        } catch (error) {
            next(error);
        }
    }

    async getAllCourses(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { business_unit_id } = req.params;
            const courses = await schedulerService.getAllCourses(Number(business_unit_id));
            res.success(courses, 'Courses fetched successfully');
        } catch (error) {
            next(error);
        }
    }

    async getAllInstructors(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
        try {
            const { business_unit_id } = req.params;
            const instructors = await schedulerService.getAllInstructors(Number(business_unit_id), req.user);
            res.success(instructors, 'Instructors fetched successfully');
        } catch (error) {
            next(error);
        }
    }

    async getTimeSlots(req: Request, res: Response, next: NextFunction): Promise<void> {

        try {
            const { business_unit_id } = req.params;
            const timeSlots = await schedulerService.getTimeSlots(Number(business_unit_id));
            res.success(timeSlots, 'Time slots fetched successfully');
        } catch (error) {
            next(error);
        }
    }

    async getAllSchedules(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { business_unit_id, course_id } = req.query;

            const payload: getAllSchedulesPayload = {
                business_unit_id: Number(business_unit_id),
                course_id: Number(course_id),
            };

            const schedules = await schedulerService.getAllSchedules(payload);
            res.success(schedules, 'Schedules fetched successfully');
        } catch (error) {
            next(error);
        }
    }

    async getBlockScheduleDetails(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const block_id = String(req.params['block_id'] ?? '');
            const business_unit_id = Number(req.query['business_unit_id']);
            const course_id = req.query['course_id'] != null ? Number(req.query['course_id']) : null;
            if (!block_id || !business_unit_id) {
                res.status(400).json({ success: false, message: 'block_id and business_unit_id are required' });
                return;
            }
            const schedules = await schedulerService.getBlockScheduleDetails(business_unit_id, course_id, block_id);
            res.success({ schedules }, 'Block schedule details fetched successfully');
        } catch (error) {
            next(error);
        }
    }

    async deleteSchedules(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { business_unit_id, course_id, block_ids, cells } = req.body || {};

            const payload: DeleteSchedulesPayload = {
                business_unit_id: Number(business_unit_id),
                course_id: Number(course_id),
                block_ids: Array.isArray(block_ids) ? block_ids.map((id: any) => String(id)) : undefined,
                cells: Array.isArray(cells)
                    ? cells.map((cell: any) => ({
                        time_slot_id: Number(cell.time_slot_id),
                        instructor_id: Number(cell.instructor_id),
                    }))
                    : undefined,
            };

            const result = await schedulerService.deleteSchedules(payload);
            res.success(result, 'Schedules deleted successfully');
        } catch (error) {
            next(error);
        }
    }

    async moveSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { business_unit_id, course_id, block_id, target_time_slot_id, target_instructor_id } =
                req.body || {};

            const payload: MoveSchedulePayload = {
                business_unit_id: Number(business_unit_id),
                course_id: Number(course_id),
                block_id: String(block_id),
                target_time_slot_id: Number(target_time_slot_id),
                target_instructor_id: Number(target_instructor_id),
            };

            const result = await schedulerService.moveSchedule(payload);
            res.success(result, 'Schedule moved successfully');
        } catch (error) {
            next(error);
        }
    }

    async updateSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { business_unit_id, course_id, block_id, block } = req.body || {};

            const payload: UpdateSchedulePayload = {
                business_unit_id: Number(business_unit_id),
                course_id: Number(course_id),
                block_id: String(block_id),
                block: {
                    ...block,
                    course_id: block?.course_id ? Number(block.course_id) : undefined,
                    role_id: block?.role_id ? Number(block.role_id) : undefined,
                    is_active: block?.is_active ?? true,
                    days_of_week: Array.isArray(block?.days_of_week)
                        ? block.days_of_week.map((day: any) => Number(day))
                        : block?.days_of_week,
                },
            };

            const result = await schedulerService.updateSchedule(payload);
            res.success(result, 'Schedule updated successfully');
        } catch (error) {
            next(error);
        }
    }
}
