import Joi from 'joi';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .messages({
    'number.base': 'Must be a number',
    'number.integer': 'Must be an integer',
    'number.positive': 'Must be a positive number',
  });

const optionalNumberSchema = Joi.number()
  .integer()
  .positive()
  .allow(null)
  .optional()
  .messages({
    'number.base': 'Must be a number',
    'number.integer': 'Must be an integer',
    'number.positive': 'Must be a positive number',
  });

const timeStringSchema = Joi.string()
  .pattern(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  .messages({
    'string.pattern.base': 'Must be in HH:MM 24-hour format',
  });

export const timeSlotRangeIdParamsSchema = Joi.object({
  id: Joi.number().integer().min(1).required().messages({
    'number.base': 'Time slot range ID must be a number',
    'number.integer': 'Time slot range ID must be an integer',
    'number.min': 'Time slot range ID must be at least 1',
    'any.required': 'Time slot range ID is required',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkTimeSlotRangeQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Time slot range IDs must be a comma-separated string',
    'any.required': 'At least one time slot range ID is required',
  }),
});

export const getAllTimeSlotRangesQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'Page must be a number',
    'number.integer': 'Page must be an integer',
    'number.min': 'Page must be at least 1',
  }),
  limit: Joi.number().integer().min(1).max(100).default(10).messages({
    'number.base': 'Limit must be a number',
    'number.integer': 'Limit must be an integer',
    'number.min': 'Limit must be at least 1',
    'number.max': 'Limit must not exceed 100',
  }),
  search: Joi.string().allow('').default('').messages({
    'string.base': 'Search must be a string',
  }),
  is_all: Joi.boolean().default(false).messages({
    'boolean.base': 'Show active only must be true or false',
  }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'Limited view must be true or false',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  sort: Joi.string()
    .valid(
      'created_at:asc',
      'created_at:desc',
      'updated_at:asc',
      'updated_at:desc',
      'name:asc',
      'name:desc',
      'is_active:asc',
      'is_active:desc',
      'business_unit_id:asc',
      'business_unit_id:desc',
      'id:asc',
      'id:desc',
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'string.pattern.base': 'Sort must be in format field:order',
    }),
  business_unit_id: numberSchema.optional(),
  location_id: numberSchema.optional(),
  sub_location_id: numberSchema.optional(),
  filters: Joi.string().optional().messages({
    'string.base': 'Filters must be a string',
  }),
}).options({ abortEarly: false });

const distributionItemSchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit is required',
  }),
  location_id: optionalNumberSchema,
  sub_location_id: optionalNumberSchema,
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .custom((value, helpers) => {
    // Validate hierarchy: if sub_location_id is provided, location_id must be provided
    if (value.sub_location_id && !value.location_id) {
      return helpers.error('any.custom', {
        message: 'Sub location requires a location to be selected',
      });
    }
    return value;
  });

export const createTimeSlotRangeBodySchema = Joi.object({
  start_time: timeStringSchema.required().messages({
    'any.required': 'Start time is required',
    'string.empty': 'Start time cannot be empty',
  }),
  end_time: timeStringSchema.required().messages({
    'any.required': 'End time is required',
    'string.empty': 'End time cannot be empty',
  }),
  distribution: Joi.array().items(distributionItemSchema).optional().messages({
    'array.base': 'Distribution must be an array',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
  isCopyMode: Joi.boolean().default(false).messages({
    'boolean.base': 'Copy mode must be true or false',
  }),
})
  .custom((value, helpers) => {
    // Validate that end_time is after start_time
    if (value.start_time && value.end_time) {
      const [startHours, startMinutes] = value.start_time.split(':').map(Number);
      const [endHours, endMinutes] = value.end_time.split(':').map(Number);
      const startTotal = startHours! * 60 + startMinutes!;
      const endTotal = endHours! * 60 + endMinutes!;
      
      if (endTotal <= startTotal) {
        return helpers.error('any.custom', {
          message: 'End time must be after start time',
        });
      }
    }
    return value;
  })
  .options({ abortEarly: false });

export const updateTimeSlotRangeBodySchema = Joi.object({
  start_time: timeStringSchema.optional(),
  end_time: timeStringSchema.optional(),
  distribution: Joi.array().items(distributionItemSchema).optional().messages({
    'array.base': 'Distribution must be an array',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  isCopyMode: Joi.boolean().optional().messages({
    'boolean.base': 'Copy mode must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the time slot range',
  })
  .custom((value, helpers) => {
    // Validate that end_time is after start_time if both are provided
    if (value.start_time && value.end_time) {
      const [startHours, startMinutes] = value.start_time.split(':').map(Number);
      const [endHours, endMinutes] = value.end_time.split(':').map(Number);
      const startTotal = startHours! * 60 + startMinutes!;
      const endTotal = endHours! * 60 + endMinutes!;
      
      if (endTotal <= startTotal) {
        return helpers.error('any.custom', {
          message: 'End time must be after start time',
        });
      }
    }
    return value;
  })
  .options({ abortEarly: false });

