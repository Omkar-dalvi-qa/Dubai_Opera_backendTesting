import Joi from 'joi';

export const getAllSaleChannelsQuerySchema = Joi.object({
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
  is_all: Joi.string().default(false).messages({
    'string.base': 'Show active only must be a string',
  }),
  is_limited: Joi.string().default(false).messages({
    'string.base': 'Limited view must be a string',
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
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of: created_at, updated_at, name, code, is_active',
    }),
  is_active: Joi.string().optional(),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

export const saleChannelIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Sale channel ID must be a number',
    'number.integer': 'Sale channel ID must be an integer',
    'number.positive': 'Sale channel ID must be a positive number',
    'any.required': 'Sale channel ID is required',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkSaleChannelQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Sale channel IDs must be a comma-separated string',
    'any.required': 'At least one sale channel ID is required',
  }),
});

export const productIdParamsSchema = Joi.object({
  productId: Joi.number().integer().positive().required().messages({
    'any.required': 'Product ID is required',
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
  }),
});

export const createSaleChannelBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 2 characters',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
    'string.empty': 'Name cannot be empty',
  }),
  code: Joi.string().min(2).max(100).required().messages({
    'string.base': 'Code must be a string',
    'string.min': 'Code must be at least 2 characters',
    'string.max': 'Code must not exceed 100 characters',
    'any.required': 'Code is required',
    'string.empty': 'Code cannot be empty',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateSaleChannelBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 2 characters',
    'string.max': 'Name must not exceed 255 characters',
  }),
  code: Joi.string().min(2).max(100).optional().messages({
    'string.base': 'Code must be a string',
    'string.min': 'Code must be at least 2 characters',
    'string.max': 'Code must not exceed 100 characters',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the sale channel',
  })
  .options({ abortEarly: false });
