import Joi from 'joi';

const emailSchema = Joi.string()
  .email()
  .allow(null, '')
  .messages({
    'string.email': 'must be a valid email address',
  })
  .custom(value => {
    if (value === '') {
      return null;
    }
    return value;
  });

const phoneSchema = Joi.string()
  .pattern(/^[+]?[(]?[0-9]{1,4}[)]?[-\s.]?[(]?[0-9]{1,4}[)]?[-\s.]?[0-9]{1,9}$/)
  .allow(null, '')
  .messages({
    'string.pattern.base': 'must be a valid phone number',
  })
  .custom(value => {
    if (value === '') {
      return null;
    }
    return value;
  });

const stringOrNull = (max?: number) => {
  let schema = Joi.string()
    .allow(null, '')
    .custom(value => {
      if (value === '') {
        return null;
      }
      return value;
    });

  if (max) {
    schema = schema.max(max).messages({
      'string.max': `must not exceed ${max} characters`,
    });
  }

  return schema;
};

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

export const aggregatorIdParamsSchema = Joi.object({
  id: Joi.string()
    .uuid()
    .required()
    .messages({
      'string.guid': 'aggregator id must be a valid UUID',
      'any.required': 'aggregator id is required',
      'string.empty': 'aggregator id cannot be empty',
    }),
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
  is_all: Joi.boolean().default(false).messages({
    'boolean.base': 'is_all must be a boolean',
  }),
  sortBy: Joi.string()
    .valid('created_at', 'updated_at', 'name', 'code')
    .default('created_at')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, name, code',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'sortOrder must be a string',
    'any.only': 'sortOrder must be either "asc" or "desc"',
  }),
}).options({ abortEarly: false });

export const createAggregatorBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  code: stringOrNull(50).optional(),
  commission_type: stringOrNull(50).optional(),
  commission_definition: jsonSchema.optional(),
  api_credentials: jsonSchema.optional(),
  integration_details: jsonSchema.optional(),
  support_email: emailSchema.optional(),
  support_phone: phoneSchema.optional(),
  rate_override_allowed: Joi.boolean().default(false).messages({
    'boolean.base': 'rate_override_allowed must be a boolean',
  }),
  active: Joi.boolean().default(true).messages({
    'boolean.base': 'active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateAggregatorBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  code: stringOrNull(50).optional(),
  commission_type: stringOrNull(50).optional(),
  commission_definition: jsonSchema.optional(),
  api_credentials: jsonSchema.optional(),
  integration_details: jsonSchema.optional(),
  support_email: emailSchema.optional(),
  support_phone: phoneSchema.optional(),
  rate_override_allowed: Joi.boolean().optional().messages({
    'boolean.base': 'rate_override_allowed must be a boolean',
  }),
  active: Joi.boolean().optional().messages({
    'boolean.base': 'active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

