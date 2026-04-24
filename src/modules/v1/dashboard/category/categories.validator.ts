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

export const getAllCategoriesQuerySchema = Joi.object({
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
  sortBy: Joi.string()
    .valid('id', 'name', 'slug', 'created_at', 'updated_at')
    .default('created_at')
    .messages({
      'string.base': 'Sort by must be a string',
      'any.only': 'Sort by must be one of: id, name, slug, created_at, updated_at',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'Sort order must be a string',
    'any.only': 'Sort order must be either "asc" or "desc"',
  }),
  is_active: Joi.boolean().allow(null, '').optional().messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  product_type: Joi.string()
    .valid('SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION', 'EVENT', 'CASH_CARD')
    .optional()
    .messages({
      'string.base': 'Product type must be a string',
      'any.only': 'Product type must be one of: SINGLE, BUNDLE, COURSE, PRIVATE_SESSION, EVENT, CASH_CARD',
    }),
}).options({ abortEarly: false });

export const categoryIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Category ID must be a number',
    'number.integer': 'Category ID must be an integer',
    'number.positive': 'Category ID must be positive',
    'any.required': 'Category ID is required',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkCategoryQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'IDs must be a string',
    'any.required': 'IDs query parameter is required',
  }),
});

export const createCategoryBodySchema = Joi.object({
  product_type: Joi.string()
    .valid('SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION', 'EVENT', 'CASH_CARD')
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'Product type must be a string',
      'any.only': 'Product type must be one of: SINGLE, BUNDLE, COURSE, PRIVATE_SESSION, EVENT, CASH_CARD',
    }),
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character long',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
    'string.empty': 'Name cannot be empty',
  }),
  description: stringOrNull(1000).optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Is active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateCategoryBodySchema = Joi.object({
  product_type: Joi.string()
    .valid('SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION', 'EVENT', 'CASH_CARD')
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'Product type must be a string',
      'any.only': 'Product type must be one of: SINGLE, BUNDLE, COURSE, PRIVATE_SESSION, EVENT, CASH_CARD',
    }),
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character long',
    'string.max': 'Name must not exceed 255 characters',
  }),
  slug: Joi.string().max(255).allow(null, '').optional().messages({
    'string.base': 'Slug must be a string',
    'string.max': 'Slug must not exceed 255 characters',
  }),
  description: stringOrNull(1000).optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Is active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided for update',
  })
  .options({ abortEarly: false });

