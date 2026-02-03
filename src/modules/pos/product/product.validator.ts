import Joi from 'joi';

const dateStringSchema = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .messages({
    'string.pattern.base': 'date must be in YYYY-MM-DD format',
  });

export const getAllProductsQuerySchema = Joi.object({
  date: dateStringSchema.optional().messages({
    'string.pattern.base': 'date must be in YYYY-MM-DD format',
  }),
  category_id: Joi.number().integer().positive().allow(null, '').optional().messages({
    'number.base': 'category_id must be a number',
    'number.integer': 'category_id must be an integer',
    'number.positive': 'category_id must be a positive number',
  }),
  product_type: Joi.string().valid('PRODUCT', 'COURSE').optional().messages({
    'string.base': 'product_type must be a string',
    'any.only': 'product_type must be either "PRODUCT" or "COURSE"',
  }),
}).options({ abortEarly: false });
