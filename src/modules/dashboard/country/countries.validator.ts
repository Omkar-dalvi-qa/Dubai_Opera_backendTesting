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
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, name, code, is_active',
    }),
  is_active: Joi.string().optional(),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkCountryQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

export const countryIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'id must be a number',
    'number.integer': 'id must be an integer',
    'number.positive': 'id must be positive',
    'any.required': 'country id is required',
  }),
});

export const createCountryBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 2 characters long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  code: Joi.string().min(2).max(10).required().messages({
    'string.base': 'code must be a string',
    'string.min': 'code must be at least 2 characters long',
    'string.max': 'code must not exceed 10 characters',
    'any.required': 'code is required',
    'string.empty': 'code cannot be empty',
  }),
  iso_code: stringOrNull().max(10).optional().messages({
    'string.max': 'iso_code must not exceed 10 characters',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  denominations: Joi.array()
    .items(
      Joi.object({
        value: numberOrNull().required().messages({
          'number.base': 'value must be a number',
          'any.required': 'value is required',
        }),
        is_active: Joi.boolean().default(true).messages({
          'boolean.base': 'is_active must be a boolean',
        }),
      }),
    )
    .required()
    .messages({
      'array.base': 'denominations must be an array',
      'array.min': 'at least one denomination must be provided',
      'object.base': 'each denomination must be an object',
      'object.min': 'at least one field must be provided for each denomination',
    }),
  currency_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'currency_id must be a number',
    'number.integer': 'currency_id must be an integer',
    'number.positive': 'currency_id must be positive',
  }),
}).options({ abortEarly: false });

export const updateCountryBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 2 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  code: Joi.string().min(2).max(10).optional().messages({
    'string.base': 'code must be a string',
    'string.min': 'code must be at least 2 characters long',
    'string.max': 'code must not exceed 10 characters',
  }),
  iso_code: stringOrNull().max(10).optional().messages({
    'string.max': 'iso_code must not exceed 10 characters',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  denominations: Joi.array()
    .items(
      Joi.object({
        value: numberOrNull().required().messages({
          'number.base': 'value must be a number',
          'any.required': 'value is required',
        }),
        is_active: Joi.boolean().default(true).messages({
          'boolean.base': 'is_active must be a boolean',
        }),
      }),
    )
    .optional()
    .messages({
      'array.base': 'denominations must be an array',
      'array.min': 'at least one denomination must be provided',
      'object.base': 'each denomination must be an object',
      'object.min': 'at least one field must be provided for each denomination',
    }),
  currency_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'currency_id must be a number',
    'number.integer': 'currency_id must be an integer',
    'number.positive': 'currency_id must be positive',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });
