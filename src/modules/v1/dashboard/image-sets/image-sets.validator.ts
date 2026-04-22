import Joi from 'joi';

export const imageSetIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Image set ID must be a number',
    'number.integer': 'Image set ID must be an integer',
    'number.positive': 'Image set ID must be a positive number',
    'any.required': 'Image set ID is required',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkImageSetQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Image set IDs must be a comma-separated string',
    'any.required': 'At least one image set ID is required',
  }),
});

export const getAllImageSetsQuerySchema = Joi.object({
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
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  is_primary: Joi.boolean().optional().messages({
    'boolean.base': 'Primary flag must be true or false',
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
    'string.base': 'Sort must be a string',
    'any.only': 'Sort must be one of the allowed values',
  }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'Limited view must be true or false',
  }),
}).options({ abortEarly: false });

export const createImageSetBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).required().messages({
    'string.base': 'Image set name must be a string',
    'string.min': 'Image set name must be at least 2 characters long',
    'string.max': 'Image set name must not exceed 255 characters',
    'any.required': 'Image set name is required',
    'string.empty': 'Image set name cannot be empty',
  }),
  description: Joi.string().max(1000).allow(null, '').optional().messages({
    'string.base': 'Description must be a string',
    'string.max': 'Description must not exceed 1000 characters',
  }),
  width: Joi.number().integer().positive().required().messages({
    'number.base': 'Width must be a number',
    'number.integer': 'Width must be an integer',
    'number.positive': 'Width must be a positive number',
    'any.required': 'Width is required',
  }),
  height: Joi.number().integer().positive().required().messages({
    'number.base': 'Height must be a number',
    'number.integer': 'Height must be an integer',
    'number.positive': 'Height must be a positive number',
    'any.required': 'Height is required',
  }),
  is_primary: Joi.boolean().default(false).messages({
    'boolean.base': 'Primary flag must be true or false',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateImageSetBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).optional().messages({
    'string.base': 'Image set name must be a string',
    'string.min': 'Image set name must be at least 2 characters long',
    'string.max': 'Image set name must not exceed 255 characters',
  }),
  description: Joi.string().max(1000).allow(null, '').optional().messages({
    'string.base': 'Description must be a string',
    'string.max': 'Description must not exceed 1000 characters',
  }),
  width: Joi.number().integer().positive().optional().messages({
    'number.base': 'Width must be a number',
    'number.integer': 'Width must be an integer',
    'number.positive': 'Width must be a positive number',
  }),
  height: Joi.number().integer().positive().optional().messages({
    'number.base': 'Height must be a number',
    'number.integer': 'Height must be an integer',
    'number.positive': 'Height must be a positive number',
  }),
  is_primary: Joi.boolean().optional().messages({
    'boolean.base': 'Primary flag must be true or false',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the image set',
  })
  .options({ abortEarly: false });

