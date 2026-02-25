import { Request, Response, NextFunction } from 'express';
import { CourseService } from './course.service';
import type { GetCoursesQuery } from './course.types';

const courseService = new CourseService();

export class CourseController {
  /**
   * GET /courses?business_unit_id= — list published courses for a business unit
   */
  async getCourses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { business_unit_id } = req.query as unknown as GetCoursesQuery;
      const courses = await courseService.getCourses(business_unit_id);
      res.success(courses, 'Courses fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /courses/:courseId — get a single published course by id
   */
  async getCourseById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { courseId } = req.params as { courseId: string };
      const id = Number(courseId);
      const course = await courseService.getCourseById(id);
      res.success(course, 'Course fetched successfully');
    } catch (error) {
      if (error instanceof Error && error.message === 'Course was not found') {
        res.fail('Course was not found', 404);
        return;
      }
      next(error);
    }
  }
}
