import Joi from 'joi';

const uuidSchema = Joi.string()
  .uuid({ version: 'uuidv4' })
  .messages({
    'string.guid': 'must be a valid UUID',
  });

const stringOrNull = () =>
  Joi.string()
    .allow(null, '')
    .custom(value => {
      if (value === '') {
        return null;
      }
      return value;
    });

const emailSchema = Joi.string()
  .email()
  .allow(null, '')
  .custom(value => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
    'string.email': 'must be a valid email address',
  });

const phoneSchema = Joi.string()
  .pattern(/^[+]?[(]?[0-9]{1,4}[)]?[-\s.]?[(]?[0-9]{1,4}[)]?[-\s.]?[0-9]{1,9}$/)
  .allow(null, '')
  .custom(value => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
    'string.pattern.base': 'must be a valid phone number',
  });

const jsonSchema = Joi.alternatives()
  .try(
    Joi.object().unknown(true),
    Joi.string()
      .allow(null, '')
      .custom(value => {
        if (value === '') {
          return null;
        }
        try {
          return JSON.parse(value);
        } catch (error) {
          throw new Error('must be valid JSON');
        }
      }),
  )
  .messages({
    'alternatives.match': 'must be a valid JSON object',
  });

export const getAllAggregatorsQuerySchema = Joi.object({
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
    .valid('created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc', 'name:asc', 'name:desc', 'code:asc', 'code:desc', 'commission_type:asc', 'commission_type:desc', 'is_active:asc', 'is_active:desc')
    .default('created_at:desc')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, name, code, commission_type, is_active',
    }),
  is_active: Joi.string().optional(),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

export const aggregatorIdParamsSchema = Joi.object({
  id: Joi.alternatives()
    .try(
      uuidSchema,
      Joi.string().valid('new')
    )
    .required()
    .messages({
      'any.required': 'aggregator id is required',
      'string.empty': 'aggregator id cannot be empty',
      'alternatives.match': 'aggregator id must be a valid UUID or "new"',
    }),
});

export const createAggregatorBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  code: stringOrNull().max(50).optional().messages({
    'string.max': 'code must not exceed 50 characters',
  }),
  commission_type: stringOrNull().max(50).optional().messages({
    'string.max': 'commission_type must not exceed 50 characters',
  }),
  commission_definition: jsonSchema.optional(),
  api_credentials: jsonSchema.optional(),
  integration_details: jsonSchema.optional(),
  support_email: emailSchema.optional(),
  support_phone: phoneSchema.optional(),
  rate_override_allowed: Joi.boolean().default(false).messages({
    'boolean.base': 'rate_override_allowed must be a boolean',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateAggregatorBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  code: stringOrNull().max(50).optional().messages({
    'string.max': 'code must not exceed 50 characters',
  }),
  commission_type: stringOrNull().max(50).optional().messages({
    'string.max': 'commission_type must not exceed 50 characters',
  }),
  commission_definition: jsonSchema.optional(),
  api_credentials: jsonSchema.optional(),
  integration_details: jsonSchema.optional(),
  support_email: emailSchema.optional(),
  support_phone: phoneSchema.optional(),
  rate_override_allowed: Joi.boolean().optional().messages({
    'boolean.base': 'rate_override_allowed must be a boolean',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

