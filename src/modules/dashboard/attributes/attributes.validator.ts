import Joi from 'joi';

export const attributeIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'id must be a number',
    'number.integer': 'id must be an integer',
    'number.positive': 'id must be positive',
    'any.required': 'attribute id is required',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkAttributeQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

export const getAllAttributesQuerySchema = Joi.object({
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
  is_all: Joi.boolean().messages({
    'boolean.base': 'is_all must be a boolean',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  is_limited: Joi.boolean().optional().messages({
    'boolean.base': 'is_limited must be a boolean',
  }),
  sort: Joi.string().valid('id:asc', 'id:desc', 'name:asc', 'name:desc', 'slug:asc', 'slug:desc', 'created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc', 'is_active:asc', 'is_active:desc').default('created_at:desc').messages({
    'string.base': 'sortBy must be a string',
    'any.only': 'sortBy must be one of: id, name, slug, created_at, updated_at',
  }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'sortOrder must be a string',
    'any.only': 'sortOrder must be either "asc" or "desc"',
  }),
}).options({ abortEarly: false });

export const createAttributeBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  slug: Joi.string()
    .min(1)
    .max(255)
    .pattern(/^[a-z0-9-]+$/)
    .optional()
    .messages({
      'string.base': 'slug must be a string',
      'string.min': 'slug must be at least 1 character long',
      'string.max': 'slug must not exceed 255 characters',
      'string.pattern.base': 'slug must contain only lowercase letters, numbers, and hyphens',
    }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  values: Joi.array().items(Joi.object({
    value: Joi.string().min(1).max(255).required().messages({
      'string.base': 'value must be a string',
      'string.min': 'value must be at least 1 character long',
      'string.max': 'value must not exceed 255 characters',
    }),
    sort_order: Joi.number().integer().positive().default(0).messages({
      'number.base': 'sort_order must be a number',
      'number.integer': 'sort_order must be an integer',
      'number.positive': 'sort_order must be positive',
    }),
  })).optional().messages({
    'array.base': 'values must be an array',
    'array.items': 'values must be an array of objects',
  }),
}).options({ abortEarly: false });

export const updateAttributeBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
  }),
  slug: Joi.string()
    .min(1)
    .max(255)
    .pattern(/^[a-z0-9-]+$/)
    .optional()
    .messages({
      'string.base': 'slug must be a string',
      'string.min': 'slug must be at least 1 character long',
      'string.max': 'slug must not exceed 255 characters',
      'string.pattern.base': 'slug must contain only lowercase letters, numbers, and hyphens',
    }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  values: Joi.array().items(Joi.object({
    value: Joi.string().min(1).max(255).required().messages({
      'string.base': 'value must be a string',
      'string.min': 'value must be at least 1 character long',
      'string.max': 'value must not exceed 255 characters',
    }),
    sort_order: Joi.number().integer().positive().default(0).messages({
      'number.base': 'sort_order must be a number',
      'number.integer': 'sort_order must be an integer',
      'number.positive': 'sort_order must be positive',
    }),
  })).optional().messages({
    'array.base': 'values must be an array',
    'array.items': 'values must be an array of objects',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

