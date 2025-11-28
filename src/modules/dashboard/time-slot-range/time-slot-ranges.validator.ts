import Joi from 'joi';

const uuidSchema = Joi.string()
  .uuid({ version: 'uuidv4' })
  .messages({
    'string.guid': 'must be a valid UUID',
  });

const timeStringSchema = Joi.string()
  .pattern(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  .messages({
    'string.pattern.base': 'must be in HH:MM 24-hour format',
  });

export const timeSlotRangeIdParamsSchema = Joi.object({
  id: Joi.number().integer().min(1).required().messages({
    'number.base': 'time_slot_range id must be a number',
    'number.integer': 'time_slot_range id must be an integer',
    'number.min': 'time_slot_range id must be at least 1',
    'any.required': 'time_slot_range id is required',
  }),
});

export const getAllTimeSlotRangesQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'page must be a number',
    'number.integer': 'page must be an integer',
    'number.min': 'page must be at least 1',
  }),
  limit: Joi.number().integer().min(1).max(100).default(10).messages({
    'number.base': 'limit must be a number',
    'number.integer': 'limit must be an integer',
    'number.min': 'limit must be at least 1',
    'number.max': 'limit must not exceed 100',
  }),
  search: Joi.string().allow('').default('').messages({
    'string.base': 'search must be a string',
  }),
  is_all: Joi.boolean().default(false).messages({
    'boolean.base': 'is_all must be a boolean',
  }),
  sortBy: Joi.string()
    .valid('created_at', 'updated_at', 'name')
    .default('created_at')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, name',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'sortOrder must be a string',
    'any.only': 'sortOrder must be either "asc" or "desc"',
  }),
  business_unit_id: uuidSchema.optional(),
  location_id: uuidSchema.optional(),
  sub_location_id: uuidSchema.optional(),
}).options({ abortEarly: false });

export const createTimeSlotRangeBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  start_time: timeStringSchema.required().messages({
    'any.required': 'start_time is required',
    'string.empty': 'start_time cannot be empty',
  }),
  end_time: timeStringSchema.required().messages({
    'any.required': 'end_time is required',
    'string.empty': 'end_time cannot be empty',
  }),
  business_unit_id: uuidSchema.allow(null).optional().messages({
    'string.guid': 'business_unit_id must be a valid UUID',
  }),
  location_id: uuidSchema.allow(null).optional().messages({
    'string.guid': 'location_id must be a valid UUID',
  }),
  sub_location_id: uuidSchema.allow(null).optional().messages({
    'string.guid': 'sub_location_id must be a valid UUID',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
})
  .custom((value, helpers) => {
    // Validate hierarchy: if sub_location_id is provided, location_id must be provided
    if (value.sub_location_id && !value.location_id) {
      return helpers.error('any.custom', {
        message: 'sub_location_id requires location_id',
      });
    }
    // Validate hierarchy: if location_id is provided, business_unit_id must be provided
    if (value.location_id && !value.business_unit_id) {
      return helpers.error('any.custom', {
        message: 'location_id requires business_unit_id',
      });
    }
    return value;
  })
  .options({ abortEarly: false });

export const updateTimeSlotRangeBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  start_time: timeStringSchema.optional(),
  end_time: timeStringSchema.optional(),
  business_unit_id: uuidSchema.allow(null).optional().messages({
    'string.guid': 'business_unit_id must be a valid UUID',
  }),
  location_id: uuidSchema.allow(null).optional().messages({
    'string.guid': 'location_id must be a valid UUID',
  }),
  sub_location_id: uuidSchema.allow(null).optional().messages({
    'string.guid': 'sub_location_id must be a valid UUID',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

