import Joi from 'joi';

const uuidSchema = Joi.string().uuid({ version: 'uuidv4' }).messages({
  'string.guid': 'must be a valid UUID',
});

const stringOrNull = () =>
  Joi.string()
    .allow(null, '')
    .custom(value => {
      if (value === '') {
        return null;
      }
      return value;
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
  is_all: Joi.string().default(false).messages({
    'string.base': 'is_all must be a string',
  }),
  is_limited: Joi.string().default(false).messages({
    'string.base': 'is_limited must be a string',
  }),
  sort: Joi.string()
    .valid(
      'created_at:asc',
      'created_at:desc',
      'updated_at:asc',
      'updated_at:desc',
      'name:asc',
      'name:desc',
      'code:asc',
      'code:desc',
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, name, code',
    }),
  is_active: Joi.string().optional(),
  organization_id: uuidSchema.optional().messages({
    'string.guid': 'organization_id must be a valid UUID',
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

export const businessUnitIdParamsSchema = Joi.object({
  id: Joi.alternatives()
    .try(
      uuidSchema,
      Joi.string().valid('new')
    )
    .required()
    .messages({
      'any.required': 'business_unit id is required',
      'string.empty': 'business_unit id cannot be empty',
      'alternatives.match': 'business_unit id must be a valid UUID or "new"',
    }),
});

export const createBusinessUnitBodySchema = Joi.object({
  organization_id: uuidSchema.required().messages({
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
  code: stringOrNull().max(50).optional().messages({
    'string.max': 'code must not exceed 50 characters',
  }),
  description: stringOrNull().max(255).optional().messages({
    'string.max': 'description must not exceed 255 characters',
  }),
  address_line1: stringOrNull().max(255).optional().messages({
    'string.max': 'address_line1 must not exceed 255 characters',
  }),
  city: stringOrNull().max(100).optional().messages({
    'string.max': 'city must not exceed 100 characters',
  }),
  country: stringOrNull().max(100).optional().messages({
    'string.max': 'country must not exceed 100 characters',
  }),
  timezone: stringOrNull().max(100).optional().messages({
    'string.max': 'timezone must not exceed 100 characters',
  }),
  phone_primary: stringOrNull().max(50).optional().messages({
    'string.max': 'phone_primary must not exceed 50 characters',
  }),
  is_franchise: Joi.boolean().default(false).messages({
    'boolean.base': 'is_franchise must be a boolean',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  roles: Joi.array().items(uuidSchema).required().messages({
    'array.base': 'roles must be an array',
    'array.min': 'roles must be at least 1',
    'any.required': 'roles is required',
  }),
}).options({ abortEarly: false });

export const updateBusinessUnitBodySchema = Joi.object({
  organization_id: uuidSchema.optional().messages({
    'string.guid': 'organization_id must be a valid UUID',
  }),
  name: Joi.string().min(3).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  code: stringOrNull().max(50).optional().messages({
    'string.max': 'code must not exceed 50 characters',
  }),
  description: stringOrNull().max(255).optional().messages({
    'string.max': 'description must not exceed 255 characters',
  }),
  address_line1: stringOrNull().max(255).optional().messages({
    'string.max': 'address_line1 must not exceed 255 characters',
  }),
  city: stringOrNull().max(100).optional().messages({
    'string.max': 'city must not exceed 100 characters',
  }),
  country: stringOrNull().max(100).optional().messages({
    'string.max': 'country must not exceed 100 characters',
  }),
  timezone: stringOrNull().max(100).optional().messages({
    'string.max': 'timezone must not exceed 100 characters',
  }),
  phone_primary: stringOrNull().max(50).optional().messages({
    'string.max': 'phone_primary must not exceed 50 characters',
  }),
  is_franchise: Joi.boolean().optional().messages({
    'boolean.base': 'is_franchise must be a boolean',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  roles: Joi.array().items(uuidSchema).required().messages({
    'array.base': 'roles must be an array',
    'array.min': 'roles must be at least 1',
    'any.required': 'roles is required',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });
