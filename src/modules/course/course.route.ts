import { Router } from 'express';
import { CourseController } from './course.controller';
import { validateRequest } from '@/middleware/validateRequest';
import { getCoursesQuerySchema, courseIdParamsSchema } from './course.validator';

const courseController = new CourseController();

const router = Router();

router.get(
  '/',
  validateRequest({
    query: getCoursesQuerySchema,
  }),
  courseController.getCourses.bind(courseController),
);

router.get(
  '/:courseId',
  validateRequest({
    params: courseIdParamsSchema,
  }),
  courseController.getCourseById.bind(courseController),
);

export default router;
