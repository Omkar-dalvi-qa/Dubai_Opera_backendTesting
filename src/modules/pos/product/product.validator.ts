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
  product_type: Joi.string().valid('PRODUCT', 'COURSE').optional().messages({
    'string.base': 'Product type must be a string',
    'any.only': 'Product type must be either PRODUCT or COURSE',
  }),
}).options({ abortEarly: false });
