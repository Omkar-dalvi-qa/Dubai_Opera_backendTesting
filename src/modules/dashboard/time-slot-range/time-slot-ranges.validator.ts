import Joi from 'joi';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .messages({
    'number.base': 'must be a number',
    'number.integer': 'must be an integer',
    'number.positive': 'must be positive',
  });

const optionalNumberSchema = Joi.number()
  .integer()
  .positive()
  .allow(null)
  .optional()
  .messages({
    'number.base': 'must be a number',
    'number.integer': 'must be an integer',
    'number.positive': 'must be positive',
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

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkTimeSlotRangeQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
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
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'is_limited must be a boolean',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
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
      'string.base': 'sort must be a string',
      'string.pattern.base': 'sort must be in format "field:order" or "field1:order1,field2:order2"',
    }),
  business_unit_id: numberSchema.optional(),
  location_id: numberSchema.optional(),
  sub_location_id: numberSchema.optional(),
  filters: Joi.string().optional().messages({
    'string.base': 'filters must be a string',
  }),
}).options({ abortEarly: false });

const distributionItemSchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  location_id: optionalNumberSchema,
  sub_location_id: optionalNumberSchema,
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
    return value;
  });

export const createTimeSlotRangeBodySchema = Joi.object({
  start_time: timeStringSchema.required().messages({
    'any.required': 'start_time is required',
    'string.empty': 'start_time cannot be empty',
  }),
  end_time: timeStringSchema.required().messages({
    'any.required': 'end_time is required',
    'string.empty': 'end_time cannot be empty',
  }),
  distribution: Joi.array().items(distributionItemSchema).optional().messages({
    'array.base': 'distribution must be an array',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  isCopyMode: Joi.boolean().default(false).messages({
    'boolean.base': 'isCopyMode must be a boolean',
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
          message: 'end_time must be after start_time',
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
    'array.base': 'distribution must be an array',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  isCopyMode: Joi.boolean().optional().messages({
    'boolean.base': 'isCopyMode must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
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
          message: 'end_time must be after start_time',
        });
      }
    }
    return value;
  })
  .options({ abortEarly: false });

