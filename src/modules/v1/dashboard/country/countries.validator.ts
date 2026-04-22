import Joi from 'joi';

const stringOrNull = () =>
  Joi.string()
    .allow(null, '')
    .custom(value => {
      if (value === '') {
        return null;
      }
      return value;
    });

const numberOrNull = () =>
  Joi.number()
    .allow(null, '')
    .custom(value => {
      if (value === '' || isNaN(value)) {
        return null;
      }
      return value;
    });

export const getAllCountriesQuerySchema = Joi.object({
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
  is_all: Joi.string().default(false).messages({
    'string.base': 'Is all must be a string',
  }),
  is_limited: Joi.string().default(false).messages({
    'string.base': 'Is limited must be a string',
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
    .default('created_at:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of: created_at, updated_at, name, code, is_active',
    }),
  is_active: Joi.string().optional(),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkCountryQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'IDs must be a string',
    'any.required': 'IDs query parameter is required',
  }),
});

export const countryIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Country ID must be a number',
    'number.integer': 'Country ID must be an integer',
    'number.positive': 'Country ID must be positive',
    'any.required': 'Country ID is required',
  }),
});

export const createCountryBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 2 characters long',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
    'string.empty': 'Name cannot be empty',
  }),
  code: Joi.string().min(2).max(10).required().messages({
    'string.base': 'Code must be a string',
    'string.min': 'Code must be at least 2 characters long',
    'string.max': 'Code must not exceed 10 characters',
    'any.required': 'Code is required',
    'string.empty': 'Code cannot be empty',
  }),
  iso_code: stringOrNull().max(10).optional().messages({
    'string.max': 'ISO code must not exceed 10 characters',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  denominations: Joi.array()
    .items(
      Joi.object({
        value: numberOrNull().required().messages({
          'number.base': 'Value must be a number',
          'any.required': 'Value is required',
        }),
        is_active: Joi.boolean().default(true).messages({
          'boolean.base': 'Is active must be a boolean',
        }),
      }),
    )
    .required()
    .messages({
      'array.base': 'Denominations must be an array',
      'array.min': 'At least one denomination must be provided',
      'object.base': 'Each denomination must be an object',
      'object.min': 'At least one field must be provided for each denomination',
    }),
  currency_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Currency ID must be a number',
    'number.integer': 'Currency ID must be an integer',
    'number.positive': 'Currency ID must be positive',
  }),
}).options({ abortEarly: false });

export const updateCountryBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 2 characters long',
    'string.max': 'Name must not exceed 255 characters',
  }),
  code: Joi.string().min(2).max(10).optional().messages({
    'string.base': 'Code must be a string',
    'string.min': 'Code must be at least 2 characters long',
    'string.max': 'Code must not exceed 10 characters',
  }),
  iso_code: stringOrNull().max(10).optional().messages({
    'string.max': 'ISO code must not exceed 10 characters',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  denominations: Joi.array()
    .items(
      Joi.object({
        value: numberOrNull().required().messages({
          'number.base': 'Value must be a number',
          'any.required': 'Value is required',
        }),
        is_active: Joi.boolean().default(true).messages({
          'boolean.base': 'Is active must be a boolean',
        }),
      }),
    )
    .optional()
    .messages({
      'array.base': 'Denominations must be an array',
      'array.min': 'At least one denomination must be provided',
      'object.base': 'Each denomination must be an object',
      'object.min': 'At least one field must be provided for each denomination',
    }),
  currency_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Currency ID must be a number',
    'number.integer': 'Currency ID must be an integer',
    'number.positive': 'Currency ID must be positive',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided for update',
  })
  .options({ abortEarly: false });
