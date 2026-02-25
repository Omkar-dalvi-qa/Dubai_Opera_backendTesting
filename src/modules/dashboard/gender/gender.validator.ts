import Joi from 'joi';

export const genderIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Gender ID must be a number',
    'number.integer': 'Gender ID must be an integer',
    'number.positive': 'Gender ID must be a positive number',
    'any.required': 'Gender ID is required',
  }),
});

export const getAllGendersQuerySchema = Joi.object({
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
  sort: Joi.string().default('created_at:desc').messages({
    'string.base': 'Sort must be a string',
  }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'Limited view must be true or false',
  }),
}).options({ abortEarly: false });

export const createGenderBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).required().messages({
    'string.base': 'Gender name must be a string',
    'string.min': 'Gender name must be at least 2 characters long',
    'string.max': 'Gender name must not exceed 255 characters',
    'any.required': 'Gender name is required',
    'string.empty': 'Gender name cannot be empty',
  }),
  code: Joi.string().min(1).max(50).allow(null, '').optional().custom(value => {
    if (value === '') return null;
    return value;
  }).messages({
    'string.base': 'Gender code must be a string',
    'string.min': 'Gender code must be at least 1 character long',
    'string.max': 'Gender code must not exceed 50 characters',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateGenderBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).optional().messages({
    'string.base': 'Gender name must be a string',
    'string.min': 'Gender name must be at least 2 characters long',
    'string.max': 'Gender name must not exceed 255 characters',
  }),
  code: Joi.string().min(1).max(50).allow(null, '').optional().custom(value => {
    if (value === '') return null;
    return value;
  }).messages({
    'string.base': 'Gender code must be a string',
    'string.min': 'Gender code must be at least 1 character long',
    'string.max': 'Gender code must not exceed 50 characters',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the gender',
  })
  .options({ abortEarly: false });
