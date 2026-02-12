import Joi from 'joi';

export const getAllSaleChannelsQuerySchema = Joi.object({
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
      'is_active:asc',
      'is_active:desc',
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, name, code, is_active',
    }),
  is_active: Joi.string().optional(),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

export const saleChannelIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'id must be a number',
    'number.integer': 'id must be an integer',
    'number.positive': 'id must be positive',
    'any.required': 'id is required',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkSaleChannelQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

export const productIdParamsSchema = Joi.object({
  productId: Joi.number().integer().positive().required().messages({
    'any.required': 'productId is required',
    'number.base': 'productId must be a number',
    'number.integer': 'productId must be an integer',
    'number.positive': 'productId must be positive',
  }),
});

export const createSaleChannelBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 2 characters long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  code: Joi.string().min(2).max(100).required().messages({
    'string.base': 'code must be a string',
    'string.min': 'code must be at least 2 characters long',
    'string.max': 'code must not exceed 100 characters',
    'any.required': 'code is required',
    'string.empty': 'code cannot be empty',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateSaleChannelBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 2 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  code: Joi.string().min(2).max(100).optional().messages({
    'string.base': 'code must be a string',
    'string.min': 'code must be at least 2 characters long',
    'string.max': 'code must not exceed 100 characters',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });
