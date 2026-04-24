import Joi from 'joi';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .messages({
    'number.base': 'Must be a number',
    'number.integer': 'Must be an integer',
    'number.positive': 'Must be a positive number',
  });

export const getAllTimezonesQuerySchema = Joi.object({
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
    'string.base': 'Show active only must be a string',
  }),
  is_limited: Joi.string().default(false).messages({
    'string.base': 'Limited view must be a string',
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
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of: created_at, updated_at, name, abbreviation, is_active, is_dst',
    }),
  is_active: Joi.string().optional(),
  is_dst: Joi.string().optional(),
  country_id: numberSchema.optional().messages({
    'number.base': 'Country ID must be a number',
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

export const timezoneIdParamsSchema = Joi.object({
  id: numberSchema
    .required()
    .messages({
      'number.base': 'Timezone ID must be a number',
      'number.integer': 'Timezone ID must be an integer',
      'number.positive': 'Timezone ID must be a positive number',
      'any.required': 'Timezone ID is required',
    }),
});

export const createTimezoneBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 2 characters',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
    'string.empty': 'Name cannot be empty',
  }),
  abbreviation: Joi.string().min(1).max(10).required().messages({
    'string.base': 'Abbreviation must be a string',
    'string.min': 'Abbreviation must be at least 1 character',
    'string.max': 'Abbreviation must not exceed 10 characters',
    'any.required': 'Abbreviation is required',
    'string.empty': 'Abbreviation cannot be empty',
  }),
  country_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Country ID must be a number',
    'number.integer': 'Country ID must be an integer',
    'number.positive': 'Country ID must be positive',
  }),
  is_dst: Joi.boolean().required().messages({
    'boolean.base': 'DST must be true or false',
    'any.required': 'DST is required',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateTimezoneBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 2 characters',
    'string.max': 'Name must not exceed 255 characters',
  }),
  abbreviation: Joi.string().min(1).max(10).optional().messages({
    'string.base': 'Abbreviation must be a string',
    'string.min': 'Abbreviation must be at least 1 character',
    'string.max': 'Abbreviation must not exceed 10 characters',
  }),
  country_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Country ID must be a number',
    'number.integer': 'Country ID must be an integer',
    'number.positive': 'Country ID must be positive',
  }),
  is_dst: Joi.boolean().optional().messages({
    'boolean.base': 'DST must be true or false',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the timezone',
  })
  .options({ abortEarly: false });

