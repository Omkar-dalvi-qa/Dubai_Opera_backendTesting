import Joi from 'joi';

const stringOrNull = (max?: number) => {
  let schema = Joi.string()
    .allow(null, '')
    .custom(value => {
      if (value === '') {
        return null;
      }
      return value;
    });

  if (max) {
    schema = schema.max(max).messages({
      'string.max': `Must not exceed ${max} characters`,
    });
  }

  return schema;
};

export const eventSeriesIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Event series ID must be a number',
    'number.integer': 'Event series ID must be an integer',
    'number.positive': 'Event series ID must be positive',
    'any.required': 'Event series ID is required',
  }),
});

export const deleteBulkEventSeriesQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

export const getAllEventSeriesQuerySchema = Joi.object({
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
    'boolean.base': 'Is all must be a boolean',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  is_limited: Joi.boolean().optional().messages({
    'boolean.base': 'Is limited must be a boolean',
  }),
  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  sort: Joi.string()
    .valid(
      'id:asc',
      'id:desc',
      'name:asc',
      'name:desc',
      'sort_order:asc',
      'sort_order:desc',
      'created_at:asc',
      'created_at:desc',
      'updated_at:asc',
      'updated_at:desc',
      'is_active:asc',
      'is_active:desc',
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be a valid field:order pair',
    }),
}).options({ abortEarly: false });

export const createEventSeriesBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character long',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
    'string.empty': 'Name cannot be empty',
  }),
  short_description: stringOrNull().optional(),
  description: stringOrNull().optional(),
  slug: Joi.string().min(1).max(255).allow(null, '').optional().messages({
    'string.base': 'Slug must be a string',
    'string.max': 'Slug must not exceed 255 characters',
  }),
  sort_order: Joi.number().integer().min(0).optional().messages({
    'number.base': 'Sort order must be a number',
    'number.integer': 'Sort order must be an integer',
    'number.min': 'Sort order cannot be negative',
  }),
  thumbnail_url: stringOrNull(2000).optional(),
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be positive',
    'any.required': 'Business unit ID is required',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Is active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateEventSeriesBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character long',
    'string.max': 'Name must not exceed 255 characters',
  }),
  short_description: stringOrNull().optional(),
  description: stringOrNull().optional(),
  slug: Joi.string().min(1).max(255).allow(null, '').optional().messages({
    'string.base': 'Slug must be a string',
    'string.max': 'Slug must not exceed 255 characters',
  }),
  sort_order: Joi.number().integer().min(0).optional().messages({
    'number.base': 'Sort order must be a number',
    'number.integer': 'Sort order must be an integer',
    'number.min': 'Sort order cannot be negative',
  }),
  thumbnail_url: stringOrNull(2000).optional(),
  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be positive',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Is active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided for update',
  })
  .options({ abortEarly: false });
