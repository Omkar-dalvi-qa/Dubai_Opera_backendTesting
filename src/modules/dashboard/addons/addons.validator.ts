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
  id: Joi.alternatives()
    .try(
      Joi.number().integer().positive().messages({
        'number.base': 'id must be a number',
        'number.integer': 'id must be an integer',
        'number.positive': 'id must be positive',
      }),
      Joi.string().valid('new'),
    )
    .required()
    .messages({
      'any.required': 'addon id is required',
      'alternatives.match': 'addon id must be a valid integer or "new"',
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
  type: Joi.string()
    .valid('CHECKBOX', 'RADIO', 'DROPDOWN', 'TEXT', 'QUANTITY')
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'type must be a string',
      'any.only': 'type must be one of: CHECKBOX, RADIO, DROPDOWN, TEXT, QUANTITY',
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
  type: Joi.string()
    .valid('CHECKBOX', 'RADIO', 'DROPDOWN', 'TEXT', 'QUANTITY')
    .required()
    .messages({
      'string.base': 'type must be a string',
      'any.only': 'type must be one of: CHECKBOX, RADIO, DROPDOWN, TEXT, QUANTITY',
      'any.required': 'type is required',
    }),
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
}).options({ abortEarly: false });

export const updateAddonBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
  }),
  description: stringOrNull(1000).optional(),
  type: Joi.string()
    .valid('CHECKBOX', 'RADIO', 'DROPDOWN', 'TEXT', 'QUANTITY')
    .optional()
    .messages({
      'string.base': 'type must be a string',
      'any.only': 'type must be one of: CHECKBOX, RADIO, DROPDOWN, TEXT, QUANTITY',
    }),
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
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

