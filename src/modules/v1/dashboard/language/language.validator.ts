import Joi from 'joi';

export const languageIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Language ID must be a number',
    'number.integer': 'Language ID must be an integer',
    'number.positive': 'Language ID must be a positive number',
    'any.required': 'Language ID is required',
  }),
});

export const getAllLanguagesQuerySchema = Joi.object({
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
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  is_translated: Joi.boolean().optional().messages({
    'boolean.base': 'Translated flag must be true or false',
  }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'Limited view must be true or false',
  }),
}).options({ abortEarly: false });

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkLanguageQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Language IDs must be a comma-separated string',
    'any.required': 'At least one language ID is required',
  }),
});

export const createLanguageBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).required().messages({
    'string.base': 'Language name must be a string',
    'string.min': 'Language name must be at least 2 characters long',
    'string.max': 'Language name must not exceed 255 characters',
    'any.required': 'Language name is required',
    'string.empty': 'Language name cannot be empty',
  }),
  code: Joi.string().min(2).max(10).required().messages({
    'string.base': 'Language code must be a string',
    'string.min': 'Language code must be at least 2 characters long',
    'string.max': 'Language code must not exceed 10 characters',
    'any.required': 'Language code is required',
    'string.empty': 'Language code cannot be empty',
  }),
  is_translated: Joi.boolean().default(false).messages({
    'boolean.base': 'Translated flag must be true or false',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateLanguageBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).optional().messages({
    'string.base': 'Language name must be a string',
    'string.min': 'Language name must be at least 2 characters long',
    'string.max': 'Language name must not exceed 255 characters',
  }),
  code: Joi.string().min(2).max(10).optional().messages({
    'string.base': 'Language code must be a string',
    'string.min': 'Language code must be at least 2 characters long',
    'string.max': 'Language code must not exceed 10 characters',
  }),
  is_translated: Joi.boolean().optional().messages({
    'boolean.base': 'Translated flag must be true or false',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the language',
  })
  .options({ abortEarly: false });

export const updateTranslationBodySchema = Joi.object({
  language_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Language ID must be a number',
    'number.integer': 'Language ID must be an integer',
    'number.positive': 'Language ID must be a positive number',
    'any.required': 'Language ID is required',
  }),
  key: Joi.string().min(1).required().messages({
    'string.base': 'Translation key must be a string',
    'string.min': 'Translation key must not be empty',
    'any.required': 'Translation key is required',
    'string.empty': 'Translation key cannot be empty',
  }),
  value: Joi.string().required().messages({
    'string.base': 'Translation value must be a string',
    'any.required': 'Translation value is required',
  }),
}).options({ abortEarly: false });

export const bulkTranslationBodySchema = Joi.object({
  key: Joi.string().min(1).required().messages({
    'string.base': 'Translation key must be a string',
    'string.min': 'Translation key must not be empty',
    'any.required': 'Translation key is required',
    'string.empty': 'Translation key cannot be empty',
  }),
  translations: Joi.array()
    .min(1)
    .items(
      Joi.object({
        language_id: Joi.number().integer().positive().required().messages({
          'number.base': 'Language ID must be a number',
          'number.integer': 'Language ID must be an integer',
          'number.positive': 'Language ID must be a positive number',
          'any.required': 'Language ID is required',
        }),
        value: Joi.string().required().messages({
          'string.base': 'Translation value must be a string',
          'any.required': 'Translation value is required',
        }),
      })
    )
    .required()
    .messages({
      'array.base': 'Translations must be an array',
      'array.min': 'At least one translation must be provided',
      'any.required': 'Translations are required',
    }),
}).options({ abortEarly: false });

