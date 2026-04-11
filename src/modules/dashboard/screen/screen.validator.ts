import Joi from 'joi';

export const getScreensForSchedulerQuerySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
    'any.required': 'Business unit ID is required',
  }),
}).options({ abortEarly: false });

export const screenIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Screen ID must be a number',
    'number.integer': 'Screen ID must be an integer',
    'number.positive': 'Screen ID must be a positive number',
    'any.required': 'Screen ID is required',
  }),
});

export const getAllScreensQuerySchema = Joi.object({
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
  sort: Joi.string().default('sort_order:asc,created_at:desc').messages({
    'string.base': 'Sort must be a string',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'Limited view must be true or false',
  }),
  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  location_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Location ID must be a number',
  }),
  sub_location_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Sub-location ID must be a number',
  }),
}).options({ abortEarly: false });

export const deleteBulkScreenQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Screen IDs must be a comma-separated string',
    'any.required': 'At least one screen ID is required',
  }),
});

export const createScreenBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'Screen name must be a string',
    'string.min': 'Screen name must not be empty',
    'string.max': 'Screen name must not exceed 255 characters',
    'any.required': 'Screen name is required',
  }),
  code: Joi.string().max(64).allow('', null).optional().messages({
    'string.base': 'Screen code must be a string',
    'string.max': 'Screen code must not exceed 64 characters',
  }),
  description: Joi.string().allow('', null).optional().messages({
    'string.base': 'Description must be a string',
  }),
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Business unit ID must be a number',
    'any.required': 'Business unit ID is required',
  }),
  location_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Location ID must be a number',
  }),
  sub_location_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Sub-location ID must be a number',
  }),
  sort_order: Joi.number().integer().min(0).default(0).optional().messages({
    'number.base': 'Sort order must be a number',
  }),
  is_active: Joi.boolean().default(true).optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateScreenBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Screen name must be a string',
    'string.max': 'Screen name must not exceed 255 characters',
  }),
  code: Joi.string().max(64).allow('', null).optional(),
  description: Joi.string().allow('', null).optional(),
  business_unit_id: Joi.number().integer().positive().optional(),
  location_id: Joi.number().integer().positive().allow(null).optional(),
  sub_location_id: Joi.number().integer().positive().allow(null).optional(),
  sort_order: Joi.number().integer().min(0).optional(),
  is_active: Joi.boolean().optional(),
  active_screen_layout_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Active layout ID must be a number',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the screen',
  })
  .options({ abortEarly: false });
