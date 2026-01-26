import Joi from 'joi';

export const getTransactionReportQuerySchema = Joi.object({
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
  is_all: Joi.string().default('false').messages({
    'string.base': 'is_all must be a string',
  }),
  sort: Joi.string()
    .valid(
      'transaction_date:asc',
      'transaction_date:desc',
      'product_name:asc',
      'product_name:desc',
      'customer_name:asc',
      'customer_name:desc',
      'gross_amount:asc',
      'gross_amount:desc',
      'net_price:asc',
      'net_price:desc',
    )
    .default('transaction_date:desc')
    .messages({
      'string.base': 'sort must be a string',
      'any.only': 'sort must be a valid sort option',
    }),
  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'business_unit_id must be a number',
    'number.integer': 'business_unit_id must be an integer',
    'number.positive': 'business_unit_id must be positive',
  }),
  user_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'user_id must be a number',
    'number.integer': 'user_id must be an integer',
    'number.positive': 'user_id must be positive',
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});
