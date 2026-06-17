import Joi from 'joi';

export const getDETReportQuerySchema = Joi.object({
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
      'transaction_date:asc',
      'transaction_date:desc',
      'customer_name:asc',
      'customer_name:desc',
      'sub_total:asc',
      'sub_total:desc',
      'tax_amount:asc',
      'tax_amount:desc',
      'discount_amount:asc',
      'discount_amount:desc',
      'gross_amount:asc',
      'gross_amount:desc',
      'addon_amount:asc',
      'addon_amount:desc',
      'payment_mode:asc',
      'payment_mode:desc',
      'terminal_name:asc',
      'terminal_name:desc',
      'business_unit:asc',
      'business_unit:desc',
      'location:asc',
      'location:desc',
      'sub_location:asc',
      'sub_location:desc',
      'cashier_name:asc',
      'cashier_name:desc',
      'status:asc',
      'status:desc',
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
  det_status: Joi.string().valid('PENDING', 'SUCCESS', 'FAILED', 'PROGRESS').messages({
    'string.base': 'DET Status must be a string',
    'any.only': 'DET Status must be either "pending" or "success" or "failed" or "progress"',
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});
