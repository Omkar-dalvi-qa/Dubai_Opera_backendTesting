import Joi from 'joi';

export const currencyIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Currency ID must be a number',
    'number.integer': 'Currency ID must be an integer',
    'number.positive': 'Currency ID must be a positive number',
    'any.required': 'Currency ID is required',
  }),
});

export const getAllCurrenciesQuerySchema = Joi.object({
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
    'boolean.base': 'Show active only must be true or false',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  sort: Joi.string().default('created_at:desc').messages({
    'string.base': 'Sort must be a string',
  }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'Limited view must be true or false',
  }),
}).options({ abortEarly: false });

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkCurrencyQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Currency IDs must be a comma-separated string',
    'any.required': 'At least one currency ID is required',
  }),
});

export const createCurrencyBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).required().messages({
    'string.base': 'Currency name must be a string',
    'string.min': 'Currency name must be at least 2 characters long',
    'string.max': 'Currency name must not exceed 255 characters',
    'any.required': 'Currency name is required',
    'string.empty': 'Currency name cannot be empty',
  }),
  code: Joi.string().min(2).max(10).required().messages({
    'string.base': 'Currency code must be a string',
    'string.min': 'Currency code must be at least 2 characters long',
    'string.max': 'Currency code must not exceed 10 characters',
    'any.required': 'Currency code is required',
    'string.empty': 'Currency code cannot be empty',
  }),
  symbol: Joi.string().min(1).max(10).required().messages({
    'string.base': 'Currency symbol must be a string',
    'string.min': 'Currency symbol must be at least 1 character long',
    'string.max': 'Currency symbol must not exceed 10 characters',
    'any.required': 'Currency symbol is required',
    'string.empty': 'Currency symbol cannot be empty',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateCurrencyBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).optional().messages({
    'string.base': 'Currency name must be a string',
    'string.min': 'Currency name must be at least 2 characters long',
    'string.max': 'Currency name must not exceed 255 characters',
  }),
  code: Joi.string().min(2).max(10).optional().messages({
    'string.base': 'Currency code must be a string',
    'string.min': 'Currency code must be at least 2 characters long',
    'string.max': 'Currency code must not exceed 10 characters',
  }),
  symbol: Joi.string().min(1).max(10).optional().messages({
    'string.base': 'Currency symbol must be a string',
    'string.min': 'Currency symbol must be at least 1 character long',
    'string.max': 'Currency symbol must not exceed 10 characters',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the currency',
  })
  .options({ abortEarly: false });

