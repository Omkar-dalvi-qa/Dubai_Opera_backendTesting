import Joi from 'joi';

const numberSchema = Joi.number().integer().positive().messages({
  'number.base': 'Must be a number',
  'number.integer': 'Must be an integer',
  'number.positive': 'Must be positive',
});

export const getScheduleDetailsParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'any.required': 'Schedule ID is required',
  }),
}).options({ abortEarly: false });

export const deleteScheduleParamsSchema = getScheduleDetailsParamsSchema;

export const getRoasterDataQuerySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
  instructor_ids: Joi.alternatives()
    .try(
      Joi.string()
        .optional()
        .allow('')
        .custom((value, helpers) => {
          // If empty string, allow it (will fetch all instructors)
          if (!value || value.trim() === '') {
            return value;
          }
          // Validate comma-separated string contains valid numbers
          const ids = value.split(',').map((id: string) => id.trim()).filter((id: string) => id !== '');
          if (ids.length === 0) {
            return value; // Empty is allowed
          }
          const invalidIds = ids.filter((id: string) => {
            const num = Number.parseInt(id, 10);
            return isNaN(num) || num <= 0;
          });
          if (invalidIds.length > 0) {
            return helpers.error('any.custom', { message: 'All instructor IDs must be positive integers' });
          }
          return value;
        })
        .messages({
          'string.base': 'Instructor IDs must be a string or array',
          'any.custom': 'Instructor IDs must contain valid positive integers',
        }),
      Joi.array()
        .items(numberSchema)
        .optional()
        .messages({
          'array.base': 'Instructor IDs must be a string or array',
        }),
    )
    .optional()
    .allow(null, ''),
}).options({ abortEarly: false });

const cellSchema = Joi.object({
  date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    'string.pattern.base': 'Date must be in YYYY-MM-DD format',
    'any.required': 'Date is required',
  }),
  timeSlotId: numberSchema.required().messages({
    'any.required': 'Time slot ID is required',
  }),
});

export const createScheduleSchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
  instructor_id: numberSchema.required().messages({
    'any.required': 'Instructor ID is required',
  }),
  schedule_type: Joi.string().valid('ROLE', 'PRIVATE_SESSION').required().messages({
    'any.only': 'Schedule type must be either ROLE or PRIVATE_SESSION',
    'any.required': 'Schedule type is required',
  }),
  cells: Joi.array().items(cellSchema).min(1).required().messages({
    'array.min': 'At least one cell is required',
    'any.required': 'Cells are required',
  }),
  // ROLE specific fields
  role_id: Joi.when('schedule_type', {
    is: 'ROLE',
    then: numberSchema.required().messages({
      'any.required': 'Role ID is required for ROLE schedules',
    }),
    otherwise: Joi.optional(),
  }),
  is_active: Joi.when('schedule_type', {
    is: 'ROLE',
    then: Joi.boolean().default(true),
    otherwise: Joi.optional(),
  }),
  // PRIVATE_SESSION specific fields
  course_id: Joi.when('schedule_type', {
    is: 'PRIVATE_SESSION',
    then: numberSchema.required().messages({
      'any.required': 'Course ID is required for PRIVATE_SESSION schedules',
    }),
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
  email: Joi.when('schedule_type', {
    is: 'PRIVATE_SESSION',
    then: Joi.string().email().optional().allow('', null).messages({
      'string.email': 'Email must be a valid email address',
    }),
    otherwise: Joi.optional(),
  }),
  phone: Joi.when('schedule_type', {
    is: 'PRIVATE_SESSION',
    then: Joi.string().optional().allow('', null),
    otherwise: Joi.optional(),
  }),
  price: Joi.when('schedule_type', {
    is: 'PRIVATE_SESSION',
    then: Joi.number().min(0).optional().allow(null).messages({
      'number.min': 'Price must be greater than or equal to 0',
    }),
    otherwise: Joi.optional(),
  }),
  is_paid: Joi.when('schedule_type', {
    is: 'PRIVATE_SESSION',
    then: Joi.boolean().default(false),
    otherwise: Joi.optional(),
  }),
}).options({ abortEarly: false });

export const reassignScheduleSchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
  schedule_type: Joi.string().valid('COURSE', 'ROLE', 'PRIVATE_SESSION').required().messages({
    'any.only': 'Schedule type must be COURSE, ROLE, or PRIVATE_SESSION',
    'any.required': 'Schedule type is required',
  }),
  // Old schedule identifiers
  old_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    'string.pattern.base': 'Old date must be in YYYY-MM-DD format',
    'any.required': 'Old date is required',
  }),
  old_time_slot_id: numberSchema.required().messages({
    'any.required': 'Old time slot ID is required',
  }),
  // Allow 0 for unassigned (instructor_id null) when reassigning to an instructor
  old_instructor_id: Joi.number().integer().min(0).required().messages({
    'number.base': 'Old instructor ID must be a number',
    'number.integer': 'Old instructor ID must be an integer',
    'number.min': 'Old instructor ID must be 0 (unassigned) or positive',
    'any.required': 'Old instructor ID is required',
  }),
  // New schedule values
  new_time_slot_id: numberSchema.required().messages({
    'any.required': 'New time slot ID is required',
  }),
  new_instructor_id: numberSchema.required().messages({
    'any.required': 'New instructor ID is required',
  }),
  new_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    'string.pattern.base': 'New date must be in YYYY-MM-DD format',
    'any.required': 'New date is required',
  }),
  confirm_overwrite: Joi.boolean().optional().messages({
    'boolean.base': 'Confirm overwrite must be a boolean',
  }),
}).options({ abortEarly: false });
