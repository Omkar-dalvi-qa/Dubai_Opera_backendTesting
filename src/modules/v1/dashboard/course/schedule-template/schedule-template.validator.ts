import Joi from 'joi';

const numberSchema = Joi.number().integer().positive().messages({
  'number.base': 'Must be a number',
  'number.integer': 'Must be an integer',
  'number.positive': 'Must be positive',
});

const timeSchema = Joi.string()
  .pattern(/^\d{1,2}:\d{2}(:\d{2})?$/)
  .messages({ 'string.pattern.base': 'Time must be in HH:mm or HH:mm:ss format' });

const slotSchema = Joi.object({
  instructor_id: numberSchema.required().messages({ 'any.required': 'Instructor ID is required' }),
  start_time: timeSchema.required().messages({ 'any.required': 'Start time is required' }),
  end_time: timeSchema.required().messages({ 'any.required': 'End time is required' }),
  schedule_type: Joi.string()
    .valid('ROLE', 'BREAK')
    .required()
    .messages({
      'any.only': 'Schedule type must be ROLE or BREAK',
      'any.required': 'Schedule type is required',
    }),
  instructor_role_id: Joi.when('schedule_type', {
    is: 'ROLE',
    then: numberSchema.required().messages({
      'any.required': 'Instructor role ID is required when schedule type is ROLE',
    }),
    otherwise: Joi.optional(),
  }),
}).options({ abortEarly: false });

export const createScheduleTemplateSchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
  month: Joi.number().integer().min(1).max(12).required().messages({
    'any.required': 'Month is required',
    'number.min': 'Month must be between 1 and 12',
    'number.max': 'Month must be between 1 and 12',
  }),
  year: numberSchema.required().messages({
    'any.required': 'Year is required',
  }),
  slots: Joi.array()
    .items(slotSchema)
    .min(1)
    .required()
    .messages({
      'array.min': 'At least one slot is required',
      'any.required': 'Slots are required',
    }),
}).options({ abortEarly: false });

export const getScheduleTemplatesQuerySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
  month: Joi.number().integer().min(1).max(12).required().messages({
    'any.required': 'Month is required',
    'number.min': 'Month must be between 1 and 12',
    'number.max': 'Month must be between 1 and 12',
  }),
  year: numberSchema.required().messages({
    'any.required': 'Year is required',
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
    'any.required': 'Old block ID is required',
  }),
  new_start_time: timeSchema.required().messages({
    'any.required': 'New start time is required',
  }),
  new_instructor_id: numberSchema.required().messages({
    'any.required': 'New instructor ID is required',
  }),
  interval: numberSchema.required().messages({
    'any.required': 'Interval is required (duration in minutes)',
  }),
  month: Joi.number().integer().min(1).max(12).required().messages({
    'any.required': 'Month is required',
    'number.min': 'Month must be between 1 and 12',
    'number.max': 'Month must be between 1 and 12',
  }),
  year: numberSchema.required().messages({
    'any.required': 'Year is required',
  }),
}).options({ abortEarly: false });

export const deleteScheduleTemplateParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'any.required': 'Schedule template ID is required',
  }),
}).options({ abortEarly: false });

export const copyScheduleTemplateSchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
  month: Joi.number().integer().min(1).max(12).required().messages({
    'any.required': 'Month is required',
    'number.min': 'Month must be between 1 and 12',
    'number.max': 'Month must be between 1 and 12',
  }),
  year: numberSchema.required().messages({
    'any.required': 'Year is required',
  }),
  move_block: Joi.object({
    old_block_id: numberSchema.required().messages({
      'any.required': 'Old block ID is required',
    }),
    new_start_time: timeSchema.required().messages({
      'any.required': 'New start time is required',
    }),
    new_instructor_id: numberSchema.required().messages({
      'any.required': 'New instructor ID is required',
    }),
    interval: numberSchema.required().messages({
      'any.required': 'Interval is required (duration in minutes)',
    }),
  }).optional(),
}).options({ abortEarly: false });
