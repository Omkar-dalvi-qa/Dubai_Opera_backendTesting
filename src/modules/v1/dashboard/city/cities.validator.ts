import Joi from 'joi';

export const numberSchema = Joi.number().integer().positive().messages({
  'number.base': 'Must be a number',
  'number.integer': 'Must be an integer',
  'number.positive': 'Must be positive',
});

export const getAllCitiesQuerySchema = Joi.object({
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
    .valid('created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc', 'name:asc', 'name:desc', 'is_active:asc', 'is_active:desc')
    .default('created_at:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of: created_at, updated_at, name, is_active',
    }),
  is_active: Joi.string().optional(),
  country_id: numberSchema.optional().messages({
    'number.base': 'Country ID must be a number',
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkCityQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'IDs must be a string',
    'any.required': 'IDs query parameter is required',
  }),
});

export const cityIdParamsSchema = Joi.object({
  id: Joi.alternatives()
    .try(
      numberSchema,
      Joi.string().valid('new')
    )
    .required()
    .messages({
      'any.required': 'City ID is required',
      'string.empty': 'City ID cannot be empty',
      'alternatives.match': 'City ID must be a positive integer or "new"',
    }),
});

export const createCityBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 2 characters long',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
    'string.empty': 'Name cannot be empty',
  }),
  country_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Country ID must be a number',
    'number.integer': 'Country ID must be an integer',
    'number.positive': 'Country ID must be positive',
    'any.required': 'Country ID is required',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Is active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateCityBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 2 characters long',
    'string.max': 'Name must not exceed 255 characters',
  }),
  country_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Country ID must be a number',
    'number.integer': 'Country ID must be an integer',
    'number.positive': 'Country ID must be positive',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Is active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided for update',
  })
  .options({ abortEarly: false });

