import Joi from 'joi';

const decimalSchema = Joi.alternatives()
  .try(
    Joi.number().messages({
      'number.base': '{{#label}} must be a number',
    }),
    Joi.string()
      .pattern(/^[-+]?\d+(\.\d+)?$/)
      .messages({
        'string.pattern.base': '{{#label}} must be a valid decimal string',
      }),
  )
  .messages({
    'alternatives.match':
      '{{#label}} must be a valid number or numeric string',
  });

const stringOrNull = (label: string, max?: number) => {
  let schema = Joi.string()
    .allow(null, '')
    .custom(value => {
      if (value === '') return null;
      return value;
    });

  if (max) {
    schema = schema.max(max).messages({
      'string.max': `${label} must not exceed ${max} characters`,
    });
  }

  return schema;
};

export const taxTypeIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive()
    .required()
    .messages({
      'number.base': 'Tax type ID must be a number',
      'number.integer': 'Tax type ID must be an integer',
      'number.positive': 'Tax type ID must be a positive number',
      'any.required': 'Tax type ID is required',
    }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkTaxTypeQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Tax type IDs must be a comma-separated string',
    'any.required': 'At least one tax type ID is required',
  }),
});

export const getAllTaxTypesQuerySchema = Joi.object({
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
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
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
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of: created_at, updated_at, name, code, is_active',
    }),
}).options({ abortEarly: false });

export const createTaxTypeBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 3 characters',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
    'string.empty': 'Name cannot be empty',
  }),
  code: stringOrNull('Tax code', 50).optional(),
  description: stringOrNull('Description', 255).optional(),
  value: decimalSchema.label('Tax value').required().messages({
    'any.required': 'Tax value is required',
  }),
  type: Joi.string().max(50).required().messages({
    'string.base': 'Type must be a string',
    'string.max': 'Type must not exceed 50 characters',
    'any.required': 'Type is required',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateTaxTypeBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 3 characters',
    'string.max': 'Name must not exceed 255 characters',
  }),
  code: stringOrNull('Tax code', 50).optional(),
  description: stringOrNull('Description', 255).optional(),
  value: decimalSchema.label('Tax value').optional(),
  type: Joi.string().max(50).optional().messages({
    'string.base': 'Type must be a string',
    'string.max': 'Type must not exceed 50 characters',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the tax type',
  })
  .options({ abortEarly: false });

