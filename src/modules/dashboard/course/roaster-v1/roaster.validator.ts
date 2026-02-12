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
}).options({ abortEarly: false });

export const getSchedulesQuerySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  date: Joi.string()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .required()
    .messages({
      'string.pattern.base': 'date must be in dd-mm-yyyy format',
      'any.required': 'date is required',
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

export const createScheduleSchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  date: Joi.string()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .required()
    .messages({
      'string.pattern.base': 'date must be in dd-mm-yyyy format',
      'any.required': 'date is required',
    }),
  schedule_type: Joi.string()
    .valid('ROLE', 'PRIVATE_SESSION', 'BREAK')
    .required()
    .messages({
      'any.only': 'schedule_type must be ROLE, PRIVATE_SESSION, or BREAK (COURSE cannot be created by this API)',
      'any.required': 'schedule_type is required',
    }),
  slots: Joi.array()
    .items(slotSchema)
    .min(1)
    .required()
    .messages({
      'array.min': 'At least one slot is required',
      'any.required': 'slots is required',
    }),
  instructor_role_id: Joi.when('schedule_type', {
    is: 'ROLE',
    then: numberSchema.required().messages({
      'any.required': 'instructor_role_id is required for ROLE schedules',
    }),
    otherwise: Joi.optional(),
  }),
  course_id: Joi.when('schedule_type', {
    is: 'PRIVATE_SESSION',
    then: numberSchema.optional(),
    otherwise: Joi.optional(),
  }),
  customer_name: Joi.when('schedule_type', {
    is: 'PRIVATE_SESSION',
    then: Joi.string().trim().required().messages({
      'string.empty': 'customer_name cannot be empty',
      'any.required': 'customer_name is required for PRIVATE_SESSION schedules',
    }),
    otherwise: Joi.optional(),
  }),
  customer_email: Joi.when('schedule_type', {
    is: 'PRIVATE_SESSION',
    then: Joi.string().email().optional().allow('', null),
    otherwise: Joi.optional(),
  }),
  customer_phone: Joi.when('schedule_type', {
    is: 'PRIVATE_SESSION',
    then: Joi.string().optional().allow('', null),
    otherwise: Joi.optional(),
  }),
  customer_country_code: Joi.when('schedule_type', {
    is: 'PRIVATE_SESSION',
    then: Joi.string().optional().allow('', null),
    otherwise: Joi.optional(),
  }),
  is_paid: Joi.when('schedule_type', {
    is: 'PRIVATE_SESSION',
    then: Joi.boolean().default(false),
    otherwise: Joi.optional(),
  }),
}).options({ abortEarly: false });

export const deleteScheduleParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'any.required': 'id is required',
  }),
}).options({ abortEarly: false });

export const moveBlockSchema = Joi.object({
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
}).options({ abortEarly: false });

export const copyTemplateToDateSchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  date: Joi.string()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .required()
    .messages({
      'string.pattern.base': 'date must be in dd-mm-yyyy format',
      'any.required': 'date is required',
    }),
}).options({ abortEarly: false });
