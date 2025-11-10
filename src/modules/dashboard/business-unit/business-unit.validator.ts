import Joi from 'joi';

const uuidSchema = Joi.string()
  .uuid()
  .messages({
    'string.guid': 'must be a valid UUID',
  });

const bigIntSchema = Joi.string()
  .pattern(/^[0-9]+$/)
  .messages({
    'string.pattern.base': 'must be a valid numeric string',
  });

const stringOrNull = (max?: number) => {
  let schema = Joi.string().allow(null, '').custom(value => {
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

export const businessUnitIdParamsSchema = Joi.object({
  id: uuidSchema.required().messages({
    'any.required': 'business_unit id is required',
    'string.empty': 'business_unit id cannot be empty',
  }),
});

export const getAllBusinessUnitsQuerySchema = Joi.object({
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
  organization_id: bigIntSchema.optional().messages({
    'string.pattern.base': 'organization_id must be a valid numeric string',
  }),
}).options({ abortEarly: false });

export const createBusinessUnitBodySchema = Joi.object({
  organization_id: bigIntSchema.required().messages({
    'any.required': 'organization_id is required',
    'string.empty': 'organization_id cannot be empty',
  }),
  name: Joi.string().min(3).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  code: stringOrNull(50).optional(),
  description: stringOrNull(255).optional(),
  address_line1: stringOrNull(255).optional(),
  city: stringOrNull(100).optional(),
  country: stringOrNull(100).optional(),
  timezone: stringOrNull(100).optional(),
  phone_primary: stringOrNull(50).optional(),
  is_franchise: Joi.boolean().default(false).messages({
    'boolean.base': 'is_franchise must be a boolean',
  }),
  active: Joi.boolean().default(true).messages({
    'boolean.base': 'active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateBusinessUnitBodySchema = Joi.object({
  organization_id: bigIntSchema.optional().messages({
    'string.pattern.base': 'organization_id must be a valid numeric string',
  }),
  name: Joi.string().min(3).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  code: stringOrNull(50).optional(),
  description: stringOrNull(255).optional(),
  address_line1: stringOrNull(255).optional(),
  city: stringOrNull(100).optional(),
  country: stringOrNull(100).optional(),
  timezone: stringOrNull(100).optional(),
  phone_primary: stringOrNull(50).optional(),
  is_franchise: Joi.boolean().optional().messages({
    'boolean.base': 'is_franchise must be a boolean',
  }),
  active: Joi.boolean().optional().messages({
    'boolean.base': 'active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

