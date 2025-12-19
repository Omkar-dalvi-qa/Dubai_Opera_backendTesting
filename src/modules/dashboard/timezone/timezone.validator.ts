import Joi from 'joi';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .messages({
    'number.base': 'must be a number',
    'number.integer': 'must be an integer',
    'number.positive': 'must be positive',
  });

export const getAllTimezonesQuerySchema = Joi.object({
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
      'abbreviation:asc',
      'abbreviation:desc',
      'is_active:asc',
      'is_active:desc',
      'is_dst:asc',
      'is_dst:desc'
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, name, abbreviation, is_active, is_dst',
    }),
  is_active: Joi.string().optional(),
  is_dst: Joi.string().optional(),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

export const timezoneIdParamsSchema = Joi.object({
  id: numberSchema
    .required()
    .messages({
      'number.base': 'timezone id must be a number',
      'number.integer': 'timezone id must be an integer',
      'number.positive': 'timezone id must be positive',
      'any.required': 'timezone id is required',
    }),
});

export const createTimezoneBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 2 characters long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  abbreviation: Joi.string().min(1).max(10).required().messages({
    'string.base': 'abbreviation must be a string',
    'string.min': 'abbreviation must be at least 1 character long',
    'string.max': 'abbreviation must not exceed 10 characters',
    'any.required': 'abbreviation is required',
    'string.empty': 'abbreviation cannot be empty',
  }),
  is_dst: Joi.boolean().required().messages({
    'boolean.base': 'is_dst must be a boolean',
    'any.required': 'is_dst is required',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateTimezoneBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 2 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  abbreviation: Joi.string().min(1).max(10).optional().messages({
    'string.base': 'abbreviation must be a string',
    'string.min': 'abbreviation must be at least 1 character long',
    'string.max': 'abbreviation must not exceed 10 characters',
  }),
  is_dst: Joi.boolean().optional().messages({
    'boolean.base': 'is_dst must be a boolean',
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

