import Joi from 'joi';

export const getAllContentTemplatesQuerySchema = Joi.object({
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
    'boolean.base': 'Is all must be a boolean',
  }),
  /** Same `field:order` format as other dashboard list endpoints (see event-season). */
  sort: Joi.string().default('created_at:desc').messages({
    'string.base': 'Sort must be a string',
  }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'Is limited must be a boolean',
  }),
  is_active: Joi.boolean().allow(null, '').optional().messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  content_type: Joi.string()
    .valid('EVENT_TERMS_CONDITIONS', 'EVENT_DRESS_CODE')
    .optional()
    .messages({
      'string.base': 'Content type must be a string',
      'any.only': 'Content type must be one of: EVENT_TERMS_CONDITIONS, EVENT_DRESS_CODE',
    }),
}).options({ abortEarly: false });

export const contentTemplateIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Content Template ID must be a number',
    'number.integer': 'Content Template ID must be an integer',
    'number.positive': 'Content Template ID must be positive',
    'any.required': 'Content Template ID is required',
  }),
});

export const deleteBulkContentTemplateQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'IDs must be a string',
    'any.required': 'IDs query parameter is required',
  }),
});

export const createContentTemplateBodySchema = Joi.object({
  name: Joi.string().min(1).max(128).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character long',
    'string.max': 'Name must not exceed 128 characters',
    'any.required': 'Name is required',
    'string.empty': 'Name cannot be empty',
  }),
  content_body: Joi.string().required().messages({
    'string.base': 'Content body must be a string',
    'any.required': 'Content body is required',
    'string.empty': 'Content body cannot be empty',
  }),
  content_type: Joi.string()
    .valid('EVENT_TERMS_CONDITIONS', 'EVENT_DRESS_CODE')
    .required()
    .messages({
      'string.base': 'Content type must be a string',
      'any.only': 'Content type must be one of: EVENT_TERMS_CONDITIONS, EVENT_DRESS_CODE',
      'any.required': 'Content type is required',
    }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  image_url: Joi.when('content_type', {
    is: 'EVENT_DRESS_CODE',
    then: Joi.string().trim().min(1).max(255).required().messages({
      'string.base': 'Image URL must be a string',
      'string.empty': 'An image is required for dress code templates',
      'any.required': 'An image is required for dress code templates',
      'string.max': 'Image URL must not exceed 255 characters',
    }),
    otherwise: Joi.string().trim().max(255).allow('', null).optional(),
  }),
}).options({ abortEarly: false });

export const updateContentTemplateBodySchema = Joi.object({
  name: Joi.string().min(1).max(128).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character long',
    'string.max': 'Name must not exceed 128 characters',
  }),
  content_body: Joi.string().optional().messages({
    'string.base': 'Content body must be a string',
  }),
  content_type: Joi.string()
    .valid('EVENT_TERMS_CONDITIONS', 'EVENT_DRESS_CODE')
    .optional()
    .messages({
      'string.base': 'Content type must be a string',
      'any.only': 'Content type must be one of: EVENT_TERMS_CONDITIONS, EVENT_DRESS_CODE',
    }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  image_url: Joi.string().trim().max(255).allow('', null).optional().messages({
    'string.base': 'Image URL must be a string',
    'string.max': 'Image URL must not exceed 255 characters',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided for update',
  })
  .options({ abortEarly: false });
