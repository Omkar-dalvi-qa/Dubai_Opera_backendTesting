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

export const getAllEventPresentersQuerySchema = Joi.object({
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
  is_all: Joi.string().default('false').messages({
    'string.base': 'Is all must be a string',
  }),
  is_limited: Joi.string().default('false').messages({
    'string.base': 'Is limited must be a string',
  }),
  sort: Joi.string()
    .valid(
      'created_at:asc',
      'created_at:desc',
      'updated_at:asc',
      'updated_at:desc',
      'name:asc',
      'name:desc',
      'sort_order:asc',
      'sort_order:desc',
      'is_active:asc',
      'is_active:desc',
    )
    .default('sort_order:asc')
    .messages({
      'any.only':
        'Sort must be one of: created_at, updated_at, name, sort_order, is_active (with :asc or :desc)',
    }),
  is_active: Joi.string().optional(),
});

export const deleteBulkEventPresentersQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'IDs must be a string',
    'any.required': 'IDs query parameter is required',
  }),
});

export const eventPresenterIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'ID must be a number',
    'number.integer': 'ID must be an integer',
    'number.positive': 'ID must be positive',
    'any.required': 'ID is required',
  }),
});

export const createEventPresenterBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
  }),
  description: stringOrNull(5000).optional(),
  image_url: stringOrNull(2000).optional(),
  sort_order: Joi.number().integer().min(0).optional().messages({
    'number.base': 'Sort order must be a number',
    'number.integer': 'Sort order must be an integer',
    'number.min': 'Sort order must be at least 0',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Is active must be true or false',
  }),
}).options({ abortEarly: false });

export const updateEventPresenterBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character',
    'string.max': 'Name must not exceed 255 characters',
  }),
  description: stringOrNull(5000).optional(),
  image_url: stringOrNull(2000).optional(),
  sort_order: Joi.number().integer().min(0).optional().messages({
    'number.base': 'Sort order must be a number',
    'number.integer': 'Sort order must be an integer',
    'number.min': 'Sort order must be at least 0',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Is active must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided for update',
  })
  .options({ abortEarly: false });
