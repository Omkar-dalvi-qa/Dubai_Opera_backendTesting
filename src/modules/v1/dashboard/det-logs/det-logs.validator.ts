import Joi from 'joi';

export const getAllDetLogsQuerySchema = Joi.object({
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
  sort: Joi.string()
    .valid(
      'id:asc',
      'id:desc',
      'transaction_id:asc',
      'transaction_id:desc',
    )
    .default('id:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only':
        'Sort must be one of: id:asc, id:desc, transaction_id:asc, transaction_id:desc',
    }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'Is limited must be a boolean',
  }),
  is_active: Joi.boolean().allow(null, '').optional().messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  transaction_id: Joi.number().integer().positive().allow(null, '').optional().messages({
    'number.base': 'Transaction ID must be a number',
    'number.integer': 'Transaction ID must be an integer',
    'number.positive': 'Transaction ID must be positive',
  }),
}).options({ abortEarly: false });
