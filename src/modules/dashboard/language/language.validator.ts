import Joi from 'joi';

export const languageIdParamsSchema = Joi.object({
  id: Joi.alternatives()
    .try(
      Joi.number().integer().positive().messages({
        'number.base': 'language id must be a number',
        'number.integer': 'language id must be an integer',
        'number.positive': 'language id must be a positive number',
      }),
      Joi.string().valid('new')
    )
    .required()
    .messages({
      'any.required': 'language id is required',
      'string.empty': 'language id cannot be empty',
      'alternatives.match': 'language id must be a valid integer or "new"',
    }),
});

export const getAllLanguagesQuerySchema = Joi.object({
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

export const createLanguageBodySchema = Joi.object({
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
  is_translated: Joi.boolean().default(false).messages({
    'boolean.base': 'is_translated must be a boolean',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateLanguageBodySchema = Joi.object({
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
  is_translated: Joi.boolean().optional().messages({
    'boolean.base': 'is_translated must be a boolean',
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

export const updateTranslationBodySchema = Joi.object({
  language_id: Joi.number().integer().positive().required().messages({
    'number.base': 'language_id must be a number',
    'number.integer': 'language_id must be an integer',
    'number.positive': 'language_id must be a positive number',
    'any.required': 'language_id is required',
  }),
  key: Joi.string().min(1).required().messages({
    'string.base': 'key must be a string',
    'string.min': 'key must not be empty',
    'any.required': 'key is required',
    'string.empty': 'key cannot be empty',
  }),
  value: Joi.string().required().messages({
    'string.base': 'value must be a string',
    'any.required': 'value is required',
  }),
}).options({ abortEarly: false });

export const bulkTranslationBodySchema = Joi.object({
  key: Joi.string().min(1).required().messages({
    'string.base': 'key must be a string',
    'string.min': 'key must not be empty',
    'any.required': 'key is required',
    'string.empty': 'key cannot be empty',
  }),
  translations: Joi.array()
    .min(1)
    .items(
      Joi.object({
        language_id: Joi.number().integer().positive().required().messages({
          'number.base': 'language_id must be a number',
          'number.integer': 'language_id must be an integer',
          'number.positive': 'language_id must be a positive number',
          'any.required': 'language_id is required',
        }),
        value: Joi.string().required().messages({
          'string.base': 'value must be a string',
          'any.required': 'value is required',
        }),
      })
    )
    .required()
    .messages({
      'array.base': 'translations must be an array',
      'array.min': 'translations must contain at least one translation',
      'any.required': 'translations is required',
    }),
}).options({ abortEarly: false });

