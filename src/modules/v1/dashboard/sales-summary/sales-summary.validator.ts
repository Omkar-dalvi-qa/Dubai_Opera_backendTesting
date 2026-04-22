import Joi from "joi";

export const getSalesSummaryQuerySchema = Joi.object({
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
  sort: Joi.string()
    .valid(
      'product_name:asc',
      'product_name:desc',
      'product_sku:asc',
      'product_sku:desc',
      'ticket_class_name:asc',
      'ticket_class_name:desc',
      'unit_price:asc',
      'unit_price:desc',
      'gross_qty:asc',
      'gross_qty:desc',
      'gross_value:asc',
      'gross_value:desc',
      'void_qty:asc',
      'void_qty:desc',
      'void_value:asc',
      'void_value:desc',
      'net_qty:asc',
      'net_qty:desc',
      'net_value:asc',
      'net_value:desc',
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of: product_name, product_sku, ticket_class_name, unit_price, gross_qty, gross_value, void_qty, void_value, net_qty, net_value',
    }),
  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
  }),
  user_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'User ID must be a number',
    'number.integer': 'User ID must be an integer',
    'number.positive': 'User ID must be a positive number',
  }),
  consolidated: Joi.string().default(false).messages({
    'string.base': 'Consolidated view must be a string',
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});