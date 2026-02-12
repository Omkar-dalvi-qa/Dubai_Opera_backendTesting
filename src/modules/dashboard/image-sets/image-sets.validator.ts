import Joi from 'joi';

export const imageSetIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'id must be a number',
    'number.integer': 'id must be an integer',
    'number.positive': 'id must be positive',
    'any.required': 'id is required',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkImageSetQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

export const getAllImageSetsQuerySchema = Joi.object({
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
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  is_primary: Joi.boolean().optional().messages({
    'boolean.base': 'is_primary must be a boolean',
  }),
  sort: Joi.string().valid(
    'created_at:desc',
    'created_at:asc',
    'updated_at:desc',
    'updated_at:asc',
    'name:desc',
    'name:asc',
    'width:desc',
    'width:asc',
    'height:desc',
    'height:asc',
    'is_primary:desc',
    'is_primary:asc',
    'is_active:desc',
    'is_active:asc',
    'is_primary:desc',
    'is_primary:asc',
  ).default('created_at:desc').messages({
    'string.base': 'sort must be a string',
    'any.only': 'sort must be one of the allowed values',
  }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'is_limited must be a boolean',
  }),
}).options({ abortEarly: false });

export const createImageSetBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 2 characters long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  description: Joi.string().max(1000).allow(null, '').optional().messages({
    'string.base': 'description must be a string',
    'string.max': 'description must not exceed 1000 characters',
  }),
  width: Joi.number().integer().positive().required().messages({
    'number.base': 'width must be a number',
    'number.integer': 'width must be an integer',
    'number.positive': 'width must be positive',
    'any.required': 'width is required',
  }),
  height: Joi.number().integer().positive().required().messages({
    'number.base': 'height must be a number',
    'number.integer': 'height must be an integer',
    'number.positive': 'height must be positive',
    'any.required': 'height is required',
  }),
  is_primary: Joi.boolean().default(false).messages({
    'boolean.base': 'is_primary must be a boolean',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateImageSetBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 2 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  description: Joi.string().max(1000).allow(null, '').optional().messages({
    'string.base': 'description must be a string',
    'string.max': 'description must not exceed 1000 characters',
  }),
  width: Joi.number().integer().positive().optional().messages({
    'number.base': 'width must be a number',
    'number.integer': 'width must be an integer',
    'number.positive': 'width must be positive',
  }),
  height: Joi.number().integer().positive().optional().messages({
    'number.base': 'height must be a number',
    'number.integer': 'height must be an integer',
    'number.positive': 'height must be positive',
  }),
  is_primary: Joi.boolean().optional().messages({
    'boolean.base': 'is_primary must be a boolean',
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

