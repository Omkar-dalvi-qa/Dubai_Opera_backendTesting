import Joi from 'joi';

const dateStringSchema = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .messages({
    'string.pattern.base': 'Date must be in YYYY-MM-DD format',
  });

const singleSlugSchema = Joi.string()
  .trim()
  .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i)
  .messages({
    'string.pattern.base': 'Value must be a single slug (e.g. summer-series)',
  });

const multiSlugSchema = Joi.string()
  .trim()
  .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\s*,\s*[a-z0-9]+(?:-[a-z0-9]+)*)*$/i)
  .messages({
    'string.pattern.base': 'Value must be one or more comma-separated slugs (e.g. comedy,concerts)',
  });

export const getProductsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).optional().messages({
    'number.base': 'Page must be a number',
    'number.integer': 'Page must be an integer',
    'number.min': 'Page must be greater than or equal to 1',
  }),
  limit: Joi.number().integer().min(1).optional().messages({
    'number.base': 'Limit must be a number',
    'number.integer': 'Limit must be an integer',
    'number.min': 'Limit must be greater than or equal to 1',
  }),
  product_ids: Joi.string()
    .pattern(/^\d+(,\d+)*$/)
    .optional()
    .messages({
      'string.pattern.base': 'Value must be comma-separated numeric ids (e.g. 1,2,3)',
    }),
  category: multiSlugSchema.optional(),
  series: singleSlugSchema.optional(),
  season: singleSlugSchema.optional(),
  screen: singleSlugSchema.optional(),
  start_date: dateStringSchema.optional().messages({
    'string.pattern.base': 'Start date must be in YYYY-MM-DD format',
  }),
  end_date: dateStringSchema.optional().messages({
    'string.pattern.base': 'End date must be in YYYY-MM-DD format',
  }),
  type: Joi.string().valid('past').optional().messages({
    'any.only': "Type must be 'past'",
  }),
  locale: Joi.string().allow('').optional().messages({
    'string.base': 'Locale must be a string',
  }),
  product_type: Joi.string().required().valid('PRODUCT', 'EVENT', 'CASH_CARD').messages({
    'string.base': 'Product type must be a string',
    'any.only': 'Product type must be either PRODUCT or EVENT or CASH_CARD',
    'any.required': 'Product type is required',
  }),
}).options({ abortEarly: false });

export const productSlugParamsSchema = Joi.object({
  slug: Joi.string().trim().required().messages({
    'any.required': 'Slug is required',
    'string.base': 'Slug must be a string',
    'string.empty': 'Slug is required',
  }),
});

export const getProductBySlugQuerySchema = Joi.object({
  locale: Joi.string().allow('').optional().messages({
    'string.base': 'Locale must be a string',
  }),
  password: Joi.string().trim().max(128).allow('', null).optional().messages({
    'string.max': 'password must be at most 128 characters',
  }),
}).options({ abortEarly: false });


export const getEventListForBlogCMSQuerySchema = Joi.object({}).options({ abortEarly: false });