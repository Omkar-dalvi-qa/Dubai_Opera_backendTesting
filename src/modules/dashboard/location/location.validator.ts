import Joi from 'joi';

const uuidSchema = Joi.string()
  .uuid()
  .messages({
    'string.guid': 'must be a valid UUID',
  });

const decimalSchema = Joi.alternatives()
  .try(
    Joi.number()
      .allow(null)
      .messages({
        'number.base': 'must be a number',
      }),
    Joi.string()
      .pattern(/^[-+]?\d+(\.\d+)?$/)
      .allow(null, '')
      .messages({
        'string.pattern.base': 'must be a valid decimal string',
      })
      .custom(value => {
        if (value === '') {
          return null;
        }
        return value;
      }),
  )
  .messages({
    'alternatives.types': 'must be a valid number or numeric string',
  });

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
      'string.max': `must not exceed ${max} characters`,
    });
  }

  return schema;
};

export const locationIdParamsSchema = Joi.object({
  id: uuidSchema.required().messages({
    'any.required': 'location id is required',
    'string.empty': 'location id cannot be empty',
  }),
});

export const getAllLocationsQuerySchema = Joi.object({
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
    .valid('created_at', 'updated_at', 'name', 'code')
    .default('created_at')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, name, code',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'sortOrder must be a string',
    'any.only': 'sortOrder must be either "asc" or "desc"',
  }),
  business_unit_id: uuidSchema.optional(),
}).options({ abortEarly: false });

export const createLocationBodySchema = Joi.object({
  business_unit_id: uuidSchema.required().messages({
    'any.required': 'business_unit_id is required',
    'string.empty': 'business_unit_id cannot be empty',
  }),
  name: Joi.string().min(3).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  code: stringOrNull(50).optional(),
  city: stringOrNull(100).optional(),
  country: stringOrNull(100).optional(),
  timezone: stringOrNull(100).optional(),
  latitude: decimalSchema.optional(),
  longitude: decimalSchema.optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateLocationBodySchema = Joi.object({
  business_unit_id: uuidSchema.optional(),
  name: Joi.string().min(3).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  code: stringOrNull(50).optional(),
  city: stringOrNull(100).optional(),
  country: stringOrNull(100).optional(),
  timezone: stringOrNull(100).optional(),
  latitude: decimalSchema.optional(),
  longitude: decimalSchema.optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

