import Joi from 'joi';

const decimalSchema = Joi.alternatives()
  .try(
    Joi.number().messages({
      'number.base': 'must be a number',
    }),
    Joi.string()
      .pattern(/^[-+]?\d+(\.\d+)?$/)
      .messages({
        'string.pattern.base': 'must be a valid decimal string',
      }),
  )
  .messages({
    'alternatives.match': 'must be a valid number or numeric string',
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

export const taxTypeIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive()
    .required()
    .messages({
      'number.base': 'tax_type id must be a number',
      'number.integer': 'tax_type id must be an integer',
      'number.positive': 'tax_type id must be positive',
      'any.required': 'tax_type id is required',
    }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkTaxTypeQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

export const getAllTaxTypesQuerySchema = Joi.object({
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
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  sort: Joi.string()
    .valid(
      'created_at:asc',
      'created_at:desc',
      'updated_at:asc',
      'updated_at:desc',
      'name:asc',
      'name:desc',
      'code:asc',
      'code:desc',
      'is_active:asc',
      'is_active:desc',
    )
    .default('created_at')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, name, code, is_active',
    }),
}).options({ abortEarly: false });

export const createTaxTypeBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  code: stringOrNull(50).optional(),
  description: stringOrNull(255).optional(),
  value: decimalSchema.required().messages({
    'any.required': 'value is required',
  }),
  type: Joi.string().max(50).required().messages({
    'string.base': 'type must be a string',
    'string.max': 'type must not exceed 50 characters',
    'any.required': 'type is required',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateTaxTypeBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  code: stringOrNull(50).optional(),
  description: stringOrNull(255).optional(),
  value: decimalSchema.optional(),
  type: Joi.string().max(50).optional().messages({
    'string.base': 'type must be a string',
    'string.max': 'type must not exceed 50 characters',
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

