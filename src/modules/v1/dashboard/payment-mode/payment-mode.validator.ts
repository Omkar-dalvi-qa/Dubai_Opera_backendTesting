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
      'string.max': `Value must not exceed ${max} characters`,
    });
  }

  return schema;
};

export const paymentModeIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Payment mode ID must be a number',
    'number.integer': 'Payment mode ID must be an integer',
    'number.positive': 'Payment mode ID must be a positive number',
    'any.required': 'Payment mode ID is required',
  }),
});

export const getAllPaymentModesQuerySchema = Joi.object({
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
  is_all: Joi.boolean().default(false).messages({
    'boolean.base': 'Show active only must be true or false',
  }),
  sortBy: Joi.string()
    .valid('id', 'name', 'code', 'created_at', 'updated_at')
    .default('created_at')
    .messages({
      'string.base': 'Sort field must be a string',
      'any.only': 'Sort field must be one of: ID, name, code, created at, or updated at',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'Sort order must be a string',
    'any.only': 'Sort order must be either ascending or descending',
  }),
  is_active: Joi.boolean().allow(null, '').optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const createPaymentModeBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'Payment mode name must be a string',
    'string.min': 'Payment mode name must be at least 1 character long',
    'string.max': 'Payment mode name must not exceed 255 characters',
    'any.required': 'Payment mode name is required',
    'string.empty': 'Payment mode name cannot be empty',
  }),
  code: Joi.string().max(100).allow(null, '').optional().messages({
    'string.base': 'Payment mode code must be a string',
    'string.max': 'Payment mode code must not exceed 100 characters',
  }),
  description: stringOrNull(1000).optional(),
}).options({ abortEarly: false });

export const updatePaymentModeBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Payment mode name must be a string',
    'string.min': 'Payment mode name must be at least 1 character long',
    'string.max': 'Payment mode name must not exceed 255 characters',
  }),
  code: Joi.string().max(100).allow(null, '').optional().messages({
    'string.base': 'Payment mode code must be a string',
    'string.max': 'Payment mode code must not exceed 100 characters',
  }),
  description: stringOrNull(1000).optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the payment mode',
  })
  .options({ abortEarly: false });

