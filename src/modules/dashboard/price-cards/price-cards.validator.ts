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

export const priceCardIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'id must be a number',
    'number.integer': 'id must be an integer',
    'number.positive': 'id must be positive',
    'any.required': 'id is required',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkPriceCardQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

export const getAllPriceCardsQuerySchema = Joi.object({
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
  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'business_unit_id must be a number',
    'number.integer': 'business_unit_id must be an integer',
    'number.positive': 'business_unit_id must be positive',
  }),
  sort: Joi.string().valid('created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc', 'name:asc', 'name:desc', 'is_active:asc', 'is_active:desc', 'business_unit_id:asc', 'business_unit_id:desc').default('created_at:desc').messages({
    'string.base': 'sortBy must be a string',
    'any.only': 'sortBy must be one of: created_at, updated_at, name, is_active, business_unit_id',
  }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'sortOrder must be a string',
    'any.only': 'sortOrder must be either "asc" or "desc"',
  }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'is_limited must be a boolean',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

const priceCardClassSchema = Joi.object({
  ticket_class_id: Joi.number().integer().positive().required().messages({
    'number.base': 'ticket_class_id must be a number',
    'number.integer': 'ticket_class_id must be an integer',
    'number.positive': 'ticket_class_id must be positive',
    'any.required': 'ticket_class_id is required',
  }),
  ticket_types: Joi.array()
    .items(
      Joi.object({
        ticket_type_id: Joi.number().integer().positive().required().messages({
          'number.base': 'ticket_type_id must be a number',
          'number.integer': 'ticket_type_id must be an integer',
          'number.positive': 'ticket_type_id must be positive',
          'any.required': 'ticket_type_id is required',
        }),
        price: Joi.number().positive().precision(2).required().messages({
          'number.base': 'price must be a number',
          'number.positive': 'price must be positive',
          'any.required': 'price is required',
        }),
      }),
    )
    .min(1)
    .required()
    .messages({
      'array.min': 'at least one ticket_type is required',
      'any.required': 'ticket_types is required',
    }),
});

export const createPriceCardBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
  }),
  description: stringOrNull(255).optional().messages({
    'string.max': 'description must not exceed 255 characters',
  }),
  color: stringOrNull(50).optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  classes: Joi.array().items(priceCardClassSchema).min(1).required().messages({
    'array.min': 'at least one class is required',
    'any.required': 'classes is required',
  }),
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'business_unit_id must be a number',
    'number.integer': 'business_unit_id must be an integer',
    'number.positive': 'business_unit_id must be positive',
    'any.required': 'business_unit_id is required',
  }),
  isCopyMode: Joi.boolean().optional().messages({
    'boolean.base': 'isCopyMode must be a boolean',
  }),
}).options({ abortEarly: false });

export const updatePriceCardBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  description: stringOrNull(255).optional().messages({
    'string.max': 'description must not exceed 255 characters',
  }),
  color: stringOrNull(50).optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  classes: Joi.array().items(priceCardClassSchema).min(1).optional().messages({
    'array.min': 'at least one class is required if classes is provided',
  }),
  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'business_unit_id must be a number',
    'number.integer': 'business_unit_id must be an integer',
    'number.positive': 'business_unit_id must be positive',
  }),
  isCopyMode: Joi.boolean().optional().messages({
    'boolean.base': 'isCopyMode must be a boolean',
  }),
}).options({ abortEarly: false });
