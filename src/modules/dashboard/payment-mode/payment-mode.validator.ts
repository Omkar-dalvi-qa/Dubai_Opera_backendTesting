import Joi from 'joi';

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

export const paymentModeIdParamsSchema = Joi.object({
  id: Joi.alternatives()
    .try(
      Joi.string().uuid().messages({
        'string.base': 'id must be a string',
        'string.guid': 'id must be a valid UUID',
      }),
      Joi.string().valid('new'),
    )
    .required()
    .messages({
      'any.required': 'payment mode id is required',
      'alternatives.match': 'payment mode id must be a valid UUID or "new"',
    }),
});

export const getAllPaymentModesQuerySchema = Joi.object({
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
    .valid('id', 'name', 'code', 'created_at', 'updated_at')
    .default('created_at')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: id, name, code, created_at, updated_at',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'sortOrder must be a string',
    'any.only': 'sortOrder must be either "asc" or "desc"',
  }),
  is_active: Joi.boolean().allow(null, '').optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const createPaymentModeBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  code: Joi.string().max(100).allow(null, '').optional().messages({
    'string.base': 'code must be a string',
    'string.max': 'code must not exceed 100 characters',
  }),
  description: stringOrNull(1000).optional(),
}).options({ abortEarly: false });

export const updatePaymentModeBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
  }),
  code: Joi.string().max(100).allow(null, '').optional().messages({
    'string.base': 'code must be a string',
    'string.max': 'code must not exceed 100 characters',
  }),
  description: stringOrNull(1000).optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

