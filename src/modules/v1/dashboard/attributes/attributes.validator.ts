import Joi from 'joi';

export const attributeIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Attribute ID must be a number',
    'number.integer': 'Attribute ID must be an integer',
    'number.positive': 'Attribute ID must be positive',
    'any.required': 'Attribute ID is required',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkAttributeQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'IDs must be a string',
    'any.required': 'IDs query parameter is required',
  }),
});

export const getAllAttributesQuerySchema = Joi.object({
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
  is_all: Joi.boolean().messages({
    'boolean.base': 'Is all must be a boolean',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  is_limited: Joi.boolean().optional().messages({
    'boolean.base': 'Is limited must be a boolean',
  }),
  sort: Joi.string().valid('id:asc', 'id:desc', 'name:asc', 'name:desc', 'slug:asc', 'slug:desc', 'created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc', 'is_active:asc', 'is_active:desc').default('created_at:desc').messages({
    'string.base': 'Sort must be a string',
    'any.only': 'Sort must be one of: id, name, slug, created_at, updated_at, is_active',
  }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'Sort order must be a string',
    'any.only': 'Sort order must be either "asc" or "desc"',
  }),
}).options({ abortEarly: false });

export const createAttributeBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character long',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
    'string.empty': 'Name cannot be empty',
  }),
  slug: Joi.string()
    .min(1)
    .max(255)
    .pattern(/^[a-z0-9-]+$/)
    .optional()
    .messages({
      'string.base': 'Slug must be a string',
      'string.min': 'Slug must be at least 1 character long',
      'string.max': 'Slug must not exceed 255 characters',
      'string.pattern.base': 'Slug must contain only lowercase letters, numbers, and hyphens',
    }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  values: Joi.array().items(Joi.object({
    value: Joi.string().min(1).max(255).required().messages({
      'string.base': 'Value must be a string',
      'string.min': 'Value must be at least 1 character long',
      'string.max': 'Value must not exceed 255 characters',
    }),
    sort_order: Joi.number().integer().positive().default(0).messages({
      'number.base': 'Sort order must be a number',
      'number.integer': 'Sort order must be an integer',
      'number.positive': 'Sort order must be positive',
    }),
  })).optional().messages({
    'array.base': 'Values must be an array',
    'array.items': 'Values must be an array of objects',
  }),
}).options({ abortEarly: false });

export const updateAttributeBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character long',
    'string.max': 'Name must not exceed 255 characters',
  }),
  slug: Joi.string()
    .min(1)
    .max(255)
    .pattern(/^[a-z0-9-]+$/)
    .optional()
    .messages({
      'string.base': 'Slug must be a string',
      'string.min': 'Slug must be at least 1 character long',
      'string.max': 'Slug must not exceed 255 characters',
      'string.pattern.base': 'Slug must contain only lowercase letters, numbers, and hyphens',
    }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  values: Joi.array().items(Joi.object({
    value: Joi.string().min(1).max(255).required().messages({
      'string.base': 'Value must be a string',
      'string.min': 'Value must be at least 1 character long',
      'string.max': 'Value must not exceed 255 characters',
    }),
    sort_order: Joi.number().integer().positive().default(0).messages({
      'number.base': 'Sort order must be a number',
      'number.integer': 'Sort order must be an integer',
      'number.positive': 'Sort order must be positive',
    }),
  })).optional().messages({
    'array.base': 'Values must be an array',
    'array.items': 'Values must be an array of objects',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided for update',
  })
  .options({ abortEarly: false });

