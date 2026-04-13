import Joi from 'joi';

const dateStringSchema = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .messages({
    'string.pattern.base': 'Date must be in YYYY-MM-DD format',
  });

export const getAllProductsQuerySchema = Joi.object({
  date: dateStringSchema.optional().messages({
    'string.pattern.base': 'Date must be in YYYY-MM-DD format',
  }),
  category_id: Joi.number().integer().positive().allow(null, '').optional().messages({
    'number.base': 'Category ID must be a number',
    'number.integer': 'Category ID must be an integer',
    'number.positive': 'Category ID must be a positive number',
  }),
  product_type: Joi.string().valid('PRODUCT', 'COURSE', 'EVENT', 'CASH_CARD').optional().messages({
    'string.base': 'Product type must be a string',
    'any.only': 'Product type must be one of PRODUCT, COURSE, EVENT, CASH_CARD',
  }),
  /**
   * Controls whether ticket variants are returned as separate cards or combined.
   * - separate: keep all tickets (current behavior)
   * - combined: collapse to one ticket with minimum price
   *
   * If omitted, defaults to:
   * - EVENT products: combined
   * - other products: separate
   */
  tickets_view: Joi.string().valid('separate', 'combined').optional().messages({
    'string.base': 'tickets_view must be a string',
    'any.only': 'tickets_view must be either separate or combined',
  }),
  /**
   * Optional override specifically for EVENT products.
   */
  event_tickets_view: Joi.string().valid('separate', 'combined').optional().messages({
    'string.base': 'event_tickets_view must be a string',
    'any.only': 'event_tickets_view must be either separate or combined',
  }),
}).options({ abortEarly: false });

export const getProductsSearchParamsSchema = Joi.object({
  product_type: Joi.string().valid('PRODUCT', 'COURSE', 'EVENT', 'CASH_CARD').required().messages({
    'string.base': 'Product type must be a string',
    'any.only': 'Product type must be one of PRODUCT, COURSE, EVENT, CASH_CARD',
    'any.required': 'Product type is required',
  }),
}).options({ abortEarly: false });

export const getProductsSearchQuerySchema = Joi.object({
  search: Joi.string().optional().messages({
    'string.base': 'Search must be a string',
  }),
}).options({ abortEarly: false });