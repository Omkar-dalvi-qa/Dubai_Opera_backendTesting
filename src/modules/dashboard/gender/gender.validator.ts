import Joi from 'joi';

export const genderIdParamsSchema = Joi.object({
  id: Joi.alternatives()
    .try(
      Joi.string().uuid({ version: 'uuidv4' }).messages({
        'string.guid': 'gender id must be a valid UUID',
      }),
      Joi.string().valid('new'),
    )
    .required()
    .messages({
      'any.required': 'gender id is required',
      'string.empty': 'gender id cannot be empty',
      'alternatives.match': 'gender id must be a valid UUID or "new"',
    }),
});

export const getAllGendersQuerySchema = Joi.object({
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
  sort: Joi.string().default('created_at:desc').messages({
    'string.base': 'sort must be a string',
  }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'is_limited must be a boolean',
  }),
}).options({ abortEarly: false });

export const createGenderBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 2 characters long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  code: Joi.string().min(1).max(50).allow(null, '').optional().custom(value => {
    if (value === '') return null;
    return value;
  }).messages({
    'string.base': 'code must be a string',
    'string.min': 'code must be at least 1 character long',
    'string.max': 'code must not exceed 50 characters',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateGenderBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 2 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  code: Joi.string().min(1).max(50).allow(null, '').optional().custom(value => {
    if (value === '') return null;
    return value;
  }).messages({
    'string.base': 'code must be a string',
    'string.min': 'code must be at least 1 character long',
    'string.max': 'code must not exceed 50 characters',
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
