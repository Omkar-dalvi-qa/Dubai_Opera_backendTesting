import Joi from 'joi';

/**
 * Query validation for GET /courses (list courses by business unit)
 */
export const getCoursesQuerySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'any.required': 'business_unit_id is required',
    'number.base': 'business_unit_id must be a number',
    'number.integer': 'business_unit_id must be an integer',
    'number.positive': 'business_unit_id must be a positive number',
  }),
}).options({ abortEarly: false });

/**
 * Params validation for GET /courses/:courseId (get course by id)
 */
export const courseIdParamsSchema = Joi.object({
  courseId: Joi.number().integer().positive().required().messages({
    'any.required': 'courseId is required',
    'number.base': 'courseId must be a number',
    'number.integer': 'courseId must be an integer',
    'number.positive': 'courseId must be a positive number',
  }),
}).options({ abortEarly: false });
