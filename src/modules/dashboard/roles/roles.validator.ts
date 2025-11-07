import Joi from 'joi';

const uuidSchema = Joi.string()
  .uuid()
  .allow(null, '')
  .custom((value) => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
    'string.guid': 'must be a valid UUID',
  });

const bigIntSchema = Joi.string()
  .pattern(/^[0-9]+$/)
  .messages({
    'string.pattern.base': 'must be a valid numeric string',
  });

const optionalBigIntSchema = bigIntSchema
  .allow(null, '')
  .custom((value) => {
    if (value === '') {
      return null;
    }
    return value;
  });

const descriptionSchema = Joi.string()
  .max(255)
  .allow(null, '')
  .custom((value) => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
    'string.max': 'description must not exceed 255 characters',
  });

export const getAllRolesQuerySchema = Joi.object({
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
  organization_id: optionalBigIntSchema.optional().messages({
    'string.pattern.base': 'organization_id must be a valid numeric string',
  }),
  business_unit_id: uuidSchema.optional().messages({
    'string.guid': 'business_unit_id must be a valid UUID',
  }),
}).options({ abortEarly: false });

export const roleIdParamsSchema = Joi.object({
  id: uuidSchema.required().messages({
    'any.required': 'role id is required',
    'string.empty': 'role id cannot be empty',
  }),
});

export const createRoleBodySchema = Joi.object({
  organization_id: bigIntSchema.required().messages({
    'any.required': 'organization_id is required',
    'string.empty': 'organization_id cannot be empty',
  }),
  business_unit_id: uuidSchema.optional(),
  name: Joi.string().min(3).max(100).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 100 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  description: descriptionSchema.optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateRoleBodySchema = Joi.object({
  organization_id: bigIntSchema.optional().messages({
    'string.pattern.base': 'organization_id must be a valid numeric string',
  }),
  business_unit_id: uuidSchema.optional(),
  name: Joi.string().min(3).max(100).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 100 characters',
  }),
  description: descriptionSchema.optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

