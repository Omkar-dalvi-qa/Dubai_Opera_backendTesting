import Joi from 'joi';

const numberSchema = Joi.number().integer().positive().messages({
  'number.base': 'must be a number',
  'number.integer': 'must be an integer',
  'number.positive': 'must be positive',
});

const timeSchema = Joi.string()
  .pattern(/^\d{1,2}:\d{2}(:\d{2})?$/)
  .messages({ 'string.pattern.base': 'time must be in HH:mm or HH:mm:ss format' });

const slotSchema = Joi.object({
  instructor_id: numberSchema.required().messages({ 'any.required': 'instructor_id is required' }),
  start_time: timeSchema.required().messages({ 'any.required': 'start_time is required' }),
  end_time: timeSchema.required().messages({ 'any.required': 'end_time is required' }),
  schedule_type: Joi.string()
    .valid('ROLE', 'BREAK')
    .required()
    .messages({
      'any.only': 'schedule_type must be ROLE or BREAK',
      'any.required': 'schedule_type is required',
    }),
  instructor_role_id: Joi.when('schedule_type', {
    is: 'ROLE',
    then: numberSchema.required().messages({
      'any.required': 'instructor_role_id is required for ROLE',
    }),
    otherwise: Joi.optional(),
  }),
}).options({ abortEarly: false });

export const createScheduleTemplateSchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  month: Joi.number().integer().min(1).max(12).required().messages({
    'any.required': 'month is required',
    'number.min': 'month must be 1-12',
    'number.max': 'month must be 1-12',
  }),
  year: numberSchema.required().messages({
    'any.required': 'year is required',
  }),
  slots: Joi.array()
    .items(slotSchema)
    .min(1)
    .required()
    .messages({
      'array.min': 'At least one slot is required',
      'any.required': 'slots is required',
    }),
}).options({ abortEarly: false });

export const getScheduleTemplatesQuerySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  month: Joi.number().integer().min(1).max(12).required().messages({
    'any.required': 'month is required',
    'number.min': 'month must be 1-12',
    'number.max': 'month must be 1-12',
  }),
  year: numberSchema.required().messages({
    'any.required': 'year is required',
  }),
  instructor_ids: Joi.alternatives().try(
    Joi.array().items(Joi.number()),
    Joi.string()
  ).optional(),
  course_ids: Joi.alternatives().try(
    Joi.array().items(Joi.number()),
    Joi.string()
  ).optional(),
}).options({ abortEarly: false });

export const moveTemplateBlockSchema = Joi.object({
  old_block_id: numberSchema.required().messages({
    'any.required': 'old_block_id is required',
  }),
  new_start_time: timeSchema.required().messages({
    'any.required': 'new_start_time is required',
  }),
  new_instructor_id: numberSchema.required().messages({
    'any.required': 'new_instructor_id is required',
  }),
  interval: numberSchema.required().messages({
    'any.required': 'interval is required (duration in minutes)',
  }),
  month: Joi.number().integer().min(1).max(12).required().messages({
    'any.required': 'month is required',
    'number.min': 'month must be 1-12',
    'number.max': 'month must be 1-12',
  }),
  year: numberSchema.required().messages({
    'any.required': 'year is required',
  }),
}).options({ abortEarly: false });

export const deleteScheduleTemplateParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'any.required': 'id is required',
  }),
}).options({ abortEarly: false });

export const copyScheduleTemplateSchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  month: Joi.number().integer().min(1).max(12).required().messages({
    'any.required': 'month is required',
    'number.min': 'month must be 1-12',
    'number.max': 'month must be 1-12',
  }),
  year: numberSchema.required().messages({
    'any.required': 'year is required',
  }),
  move_block: Joi.object({
    old_block_id: numberSchema.required().messages({
      'any.required': 'old_block_id is required',
    }),
    new_start_time: timeSchema.required().messages({
      'any.required': 'new_start_time is required',
    }),
    new_instructor_id: numberSchema.required().messages({
      'any.required': 'new_instructor_id is required',
    }),
    interval: numberSchema.required().messages({
      'any.required': 'interval is required (duration in minutes)',
    }),
  }).optional(),
}).options({ abortEarly: false });
