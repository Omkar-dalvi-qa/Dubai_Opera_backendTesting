import Joi from 'joi';

export const getGiftCardBuyReportQuerySchema = Joi.object({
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
    'string.base': 'Show all records must be a string',
  }),
  sort: Joi.string()
    .valid(
      'transaction_id:asc',
      'transaction_id:desc',
      'giftcard_name:asc',
      'giftcard_name:desc',
      'giftcard_amount:asc',
      'giftcard_amount:desc',
      'transaction_date:asc',
      'transaction_date:desc',
      'customer_name:asc',
      'customer_name:desc',
      'sold_price:asc',
      'sold_price:desc',
      'tax_amount:asc',
      'tax_amount:desc',
      'net_price:asc',
      'net_price:desc',
      'gross_amount:asc',
      'gross_amount:desc',
      'mode_of_payment:asc',
      'mode_of_payment:desc',
      'source:asc',
      'source:desc',
      'cashier_name:asc',
      'cashier_name:desc',
      'transaction_status:asc',
      'transaction_status:desc',
    )
    .default('transaction_date:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be a valid sort option',
    }),
  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
  }),
  user_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Cashier ID must be a number',
    'number.integer': 'Cashier ID must be an integer',
    'number.positive': 'Cashier ID must be a positive number',
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});
