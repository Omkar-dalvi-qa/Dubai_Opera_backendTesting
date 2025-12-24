import Joi from 'joi';

const stringOrNull = (max?: number) => {
  let schema = Joi.string()
    .allow(null, '')
    .custom(value => {
      if (value === '') {
        return null;
      }
      return value;
    });

  if (max) {
    schema = schema.max(max).messages({
      'string.max': `must not exceed ${max} characters`,
    });
  }

  return schema;
};

export const addonIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'id must be a number',
    'number.integer': 'id must be an integer',
    'number.positive': 'id must be positive',
    'any.required': 'addon id is required',
  }),
});

export const getAllAddonsQuerySchema = Joi.object({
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
  sortBy: Joi.string().valid('id', 'name', 'sort_order').default('sort_order').messages({
    'string.base': 'sortBy must be a string',
    'any.only': 'sortBy must be one of: id, name, sort_order',
  }),
  sortOrder: Joi.string().valid('asc', 'desc').default('asc').messages({
    'string.base': 'sortOrder must be a string',
    'any.only': 'sortOrder must be either "asc" or "desc"',
  }),
}).options({ abortEarly: false });

export const createAddonBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  description: stringOrNull(1000).optional(),
  is_required: Joi.boolean().default(false).messages({
    'boolean.base': 'is_required must be a boolean',
  }),
  image_url: stringOrNull(500).optional(),
  price: Joi.number().min(0).precision(2).default(0).messages({
    'number.base': 'price must be a number',
    'number.min': 'price must be at least 0',
  }),
  sort_order: Joi.number().integer().min(0).default(0).messages({
    'number.base': 'sort_order must be a number',
    'number.integer': 'sort_order must be an integer',
    'number.min': 'sort_order must be at least 0',
  }),
  valid_from: Joi.date().allow(null).optional().messages({
    'date.base': 'valid_from must be a valid date',
  }),
  valid_to: Joi.date().allow(null).optional().messages({
    'date.base': 'valid_to must be a valid date',
  }),
  days_of_week: Joi.array().items(Joi.string()).default([]).messages({
    'array.base': 'days_of_week must be an array',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateAddonBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
  }),
  description: stringOrNull(1000).optional(),
  is_required: Joi.boolean().optional().messages({
    'boolean.base': 'is_required must be a boolean',
  }),
  image_url: stringOrNull(500).optional(),
  price: Joi.number().min(0).precision(2).optional().messages({
    'number.base': 'price must be a number',
    'number.min': 'price must be at least 0',
  }),
  sort_order: Joi.number().integer().min(0).optional().messages({
    'number.base': 'sort_order must be a number',
    'number.integer': 'sort_order must be an integer',
    'number.min': 'sort_order must be at least 0',
  }),
  valid_from: Joi.date().allow(null).optional().messages({
    'date.base': 'valid_from must be a valid date',
  }),
  valid_to: Joi.date().allow(null).optional().messages({
    'date.base': 'valid_to must be a valid date',
  }),
  days_of_week: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'days_of_week must be an array',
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

export const addonAvailabilityIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'id must be a number',
    'number.integer': 'id must be an integer',
    'number.positive': 'id must be positive',
    'any.required': 'addon availability id is required',
  }),
});

export const createAddonAvailabilityBodySchema = Joi.object({
  addon_id: Joi.number().integer().positive().required().messages({
    'number.base': 'addon_id must be a number',
    'number.integer': 'addon_id must be an integer',
    'number.positive': 'addon_id must be positive',
    'any.required': 'addon_id is required',
  }),
  start_time: Joi.date().required().messages({
    'date.base': 'start_time must be a valid date',
    'any.required': 'start_time is required',
  }),
  end_time: Joi.date().required().greater(Joi.ref('start_time')).messages({
    'date.base': 'end_time must be a valid date',
    'any.required': 'end_time is required',
    'date.greater': 'end_time must be after start_time',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateAddonAvailabilityBodySchema = Joi.object({
  start_time: Joi.date().optional().messages({
    'date.base': 'start_time must be a valid date',
  }),
  end_time: Joi.date().optional().messages({
    'date.base': 'end_time must be a valid date',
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

