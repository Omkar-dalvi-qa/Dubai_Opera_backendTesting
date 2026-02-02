import Joi from "joi";

export const getSalesSummaryQuerySchema = Joi.object({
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
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, product_name, product_sku, ticket_class_name, unit_price, gross_qty, gross_value, void_qty, void_value, net_qty, net_value',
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
  consolidated: Joi.string().default(false).messages({
    'string.base': 'consolidated must be a string',
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});