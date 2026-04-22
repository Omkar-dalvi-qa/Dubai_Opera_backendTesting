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
}).options({ abortEarly: false });

export const getSchedulesQuerySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
  date: Joi.string()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .required()
    .messages({
      'string.pattern.base': 'Date must be in dd-mm-yyyy format',
      'any.required': 'Date is required',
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
    'any.required': 'Business unit ID is required',
  }),
  date: Joi.string()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .required()
    .messages({
      'string.pattern.base': 'Date must be in dd-mm-yyyy format',
      'any.required': 'Date is required',
    }),
  schedule_type: Joi.string()
    .valid('ROLE', 'PRIVATE_SESSION', 'BREAK')
    .required()
    .messages({
      'any.only': 'Schedule type must be ROLE, PRIVATE_SESSION, or BREAK (COURSE cannot be created by this API)',
      'any.required': 'Schedule type is required',
    }),
  slots: Joi.array()
    .items(slotSchema)
    .min(1)
    .required()
    .messages({
      'array.min': 'At least one slot is required',
      'any.required': 'Slots are required',
    }),
  instructor_role_id: Joi.when('schedule_type', {
    is: 'ROLE',
    then: numberSchema.required().messages({
      'any.required': 'Instructor role ID is required for ROLE schedules',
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
      'string.empty': 'Customer name cannot be empty',
      'any.required': 'Customer name is required for PRIVATE_SESSION schedules',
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
    'any.required': 'Schedule ID is required',
  }),
}).options({ abortEarly: false });

export const moveBlockSchema = Joi.object({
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
}).options({ abortEarly: false });

export const copyTemplateToDateSchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
  date: Joi.string()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .required()
    .messages({
      'string.pattern.base': 'Date must be in dd-mm-yyyy format',
      'any.required': 'Date is required',
    }),
}).options({ abortEarly: false });
