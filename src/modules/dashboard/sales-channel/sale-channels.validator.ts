import Joi from 'joi';

const uuidSchema = Joi.string()
  .uuid({ version: 'uuidv4' })
  .messages({
    'string.guid': 'must be a valid UUID',
  });

export const getAllSaleChannelsQuerySchema = Joi.object({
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
  is_limited: Joi.string().default(false).messages({
    'string.base': 'is_limited must be a string',
  }),
  sort: Joi.string()
    .valid('created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc', 'name:asc', 'name:desc', 'code:asc', 'code:desc', 'is_active:asc', 'is_active:desc')
    .default('created_at:desc')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, name, code, is_active',
    }),
  is_active: Joi.string().optional(),
  sale_channel_type_id: uuidSchema.optional().messages({
    'string.guid': 'sale_channel_type_id must be a valid UUID',
  }),
  commission_type: Joi.string().valid('FIXED', 'PERCENTAGE').optional(),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

export const saleChannelIdParamsSchema = Joi.object({
  id: Joi.alternatives()
    .try(
      uuidSchema,
      Joi.string().valid('new')
    )
    .required()
    .messages({
      'any.required': 'sale channel id is required',
      'string.empty': 'sale channel id cannot be empty',
      'alternatives.match': 'sale channel id must be a valid UUID or "new"',
    }),
});

const tokenSchema = Joi.object({
  token_key: Joi.string().min(1).max(255).required().messages({
    'string.base': 'token_key must be a string',
    'string.min': 'token_key must be at least 1 character long',
    'string.max': 'token_key must not exceed 255 characters',
    'any.required': 'token_key is required',
    'string.empty': 'token_key cannot be empty',
  }),
  token_secret: Joi.string().min(1).max(255).required().messages({
    'string.base': 'token_secret must be a string',
    'string.min': 'token_secret must be at least 1 character long',
    'string.max': 'token_secret must not exceed 255 characters',
    'any.required': 'token_secret is required',
    'string.empty': 'token_secret cannot be empty',
  }),
  valid_from: Joi.date().optional(),
  valid_until: Joi.date().optional().allow(null),
  ip_restriction: Joi.string().max(255).optional().allow(null, ''),
  is_active: Joi.boolean().optional(),
});

const saleChannelGroupSchema = Joi.object({
  child_sale_channel_id: uuidSchema.required().messages({
    'any.required': 'child_sale_channel_id is required',
    'string.guid': 'child_sale_channel_id must be a valid UUID',
  }),
  is_active: Joi.boolean().optional(),
});

const productPriceSchema = Joi.object({
  product_id: Joi.number().integer().positive().required().messages({
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be positive',
    'any.required': 'product_id is required',
  }),
  price_card_id: uuidSchema.optional().allow(null, '').messages({
    'string.guid': 'price_card_id must be a valid UUID',
  }),
  is_active: Joi.boolean().optional(),
});

export const createSaleChannelBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 2 characters long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  code: Joi.string().min(2).max(100).required().messages({
    'string.base': 'code must be a string',
    'string.min': 'code must be at least 2 characters long',
    'string.max': 'code must not exceed 100 characters',
    'any.required': 'code is required',
    'string.empty': 'code cannot be empty',
  }),
  commission_type: Joi.string().valid('FIXED', 'PERCENTAGE').required().messages({
    'any.required': 'commission_type is required',
    'any.only': 'commission_type must be either FIXED or PERCENTAGE',
  }),
  support_email: Joi.string().email().optional().allow(null, '').messages({
    'string.email': 'support_email must be a valid email',
  }),
  support_phone: Joi.string().max(50).optional().allow(null, ''),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  rate_override_allowed: Joi.boolean().default(false).messages({
    'boolean.base': 'rate_override_allowed must be a boolean',
  }),
  sale_channel_type_id: uuidSchema.required().messages({
    'any.required': 'sale_channel_type_id is required',
    'string.guid': 'sale_channel_type_id must be a valid UUID',
  }),
  tokens: Joi.array().items(tokenSchema).min(0).optional(),
  sale_channel_group: Joi.array().items(saleChannelGroupSchema).min(0).optional(),
  product_price: Joi.array().items(productPriceSchema).min(0).optional(),
}).options({ abortEarly: false });

export const updateSaleChannelBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 2 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  code: Joi.string().min(2).max(100).optional().messages({
    'string.base': 'code must be a string',
    'string.min': 'code must be at least 2 characters long',
    'string.max': 'code must not exceed 100 characters',
  }),
  commission_type: Joi.string().valid('FIXED', 'PERCENTAGE').optional().messages({
    'any.only': 'commission_type must be either FIXED or PERCENTAGE',
  }),
  support_email: Joi.string().email().optional().allow(null, '').messages({
    'string.email': 'support_email must be a valid email',
  }),
  support_phone: Joi.string().max(50).optional().allow(null, ''),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  rate_override_allowed: Joi.boolean().optional().messages({
    'boolean.base': 'rate_override_allowed must be a boolean',
  }),
  sale_channel_type_id: uuidSchema.optional().messages({
    'string.guid': 'sale_channel_type_id must be a valid UUID',
  }),
  tokens: Joi.array().items(tokenSchema).min(0).optional(),
  sale_channel_group: Joi.array().items(saleChannelGroupSchema).min(0).optional(),
  product_price: Joi.array().items(productPriceSchema).min(0).optional(),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

