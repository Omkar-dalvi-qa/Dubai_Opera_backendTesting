import { Request, Response, NextFunction } from 'express';


import { SchedulerService } from './scheduler.service';

const schedulerService = new SchedulerService();

export class SchedulerController {
    async createSchedule(_req: Request, _res: Response, next: NextFunction): Promise<void> {
        try {
            // const { business_unit_id, course_id, instructor_ids, course_time_slot_ids, data_blocks } = req.body;
            // const schedule = await schedulerService.createSchedule(business_unit_id, course_id, instructor_ids, course_time_slot_ids, data_blocks);
            // res.success(schedule, 'Schedule created successfully');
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

    async getAllCourses(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { business_unit_id } = req.params;
            const courses = await schedulerService.getAllCourses(Number(business_unit_id));
            res.success(courses, 'Courses fetched successfully');
        } catch (error) {
            next(error);
        }
    }

    async getAllInstructors(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { business_unit_id } = req.params;
            const instructors = await schedulerService.getAllInstructors(Number(business_unit_id));
            res.success(instructors, 'Instructors fetched successfully');
        } catch (error) {
            next(error);
        }
    }
}
