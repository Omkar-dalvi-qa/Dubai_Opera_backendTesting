import Joi from 'joi';

/**
 * Query validation for GET /courses (list courses by business unit)
 */
export const getCoursesQuerySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Business unit ID is required',
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
  }),
}).options({ abortEarly: false });

/**
 * Params validation for GET /courses/:courseId (get course by id)
 */
export const courseIdParamsSchema = Joi.object({
  courseId: Joi.number().integer().positive().required().messages({
    'any.required': 'Course ID is required',
    'number.base': 'Course ID must be a number',
    'number.integer': 'Course ID must be an integer',
    'number.positive': 'Course ID must be a positive number',
  }),
}).options({ abortEarly: false });
