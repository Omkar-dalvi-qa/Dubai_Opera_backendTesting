import Joi from 'joi';

const uuidSchema = Joi.string()
  .uuid()
  .allow(null, '')
  .custom(value => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
    'string.guid': 'must be a valid UUID',
  });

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
  id: Joi.alternatives()
    .try(
      Joi.string().uuid({ version: 'uuidv4' }).messages({
        'string.guid': 'must be a valid UUID',
      }),
      Joi.string().valid('new')
    )
    .required()
    .messages({
      'any.required': 'price_card id is required',
      'string.empty': 'price_card id cannot be empty',
      'alternatives.match': 'price_card id must be a valid UUID or "new"',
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
  sortBy: Joi.string()
    .valid('created_at', 'updated_at')
    .default('created_at')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'sortOrder must be a string',
    'any.only': 'sortOrder must be either "asc" or "desc"',
  }),
  business_unit_id: uuidSchema.optional(),
  location_id: uuidSchema.optional(),
  sub_location_id: uuidSchema.optional(),
}).options({ abortEarly: false });

const priceCardClassSchema = Joi.object({
  ticket_class_id: Joi.string().uuid().required().messages({
    'string.guid': 'ticket_class_id must be a valid UUID',
    'any.required': 'ticket_class_id is required',
  }),
  ticket_types: Joi.array()
    .items(
      Joi.object({
        ticket_type_id: Joi.string().uuid().required().messages({
          'string.guid': 'ticket_type_id must be a valid UUID',
          'any.required': 'ticket_type_id is required',
        }),
        price: Joi.number().positive().precision(2).required().messages({
          'number.base': 'price must be a number',
          'number.positive': 'price must be positive',
          'any.required': 'price is required',
        }),
      })
    )
    .min(1)
    .required()
    .messages({
      'array.min': 'at least one ticket_type is required',
      'any.required': 'ticket_types is required',
    }),
});

export const createPriceCardBodySchema = Joi.object({
  business_unit_id: Joi.string().uuid().required().messages({
    'string.guid': 'business_unit_id must be a valid UUID',
    'any.required': 'business_unit_id is required',
  }),
  location_id: uuidSchema.optional(),
  sub_location_id: uuidSchema.optional(),
  capacity_business_unit: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'capacity_business_unit must be a number',
    'number.integer': 'capacity_business_unit must be an integer',
    'number.min': 'capacity_business_unit must be at least 0',
  }),
  capacity_location: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'capacity_location must be a number',
    'number.integer': 'capacity_location must be an integer',
    'number.min': 'capacity_location must be at least 0',
  }),
  capacity_sub_location: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'capacity_sub_location must be a number',
    'number.integer': 'capacity_sub_location must be an integer',
    'number.min': 'capacity_sub_location must be at least 0',
  }),
  color: stringOrNull(50).optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  classes: Joi.array().items(priceCardClassSchema).min(1).required().messages({
    'array.min': 'at least one class is required',
    'any.required': 'classes is required',
  }),
}).options({ abortEarly: false });

export const updatePriceCardBodySchema = Joi.object({
  business_unit_id: Joi.string().uuid().optional().messages({
    'string.guid': 'business_unit_id must be a valid UUID',
  }),
  location_id: Joi.string().uuid().optional().messages({
    'string.guid': 'location_id must be a valid UUID',
  }),
  sub_location_id: Joi.string().uuid().optional().messages({
    'string.guid': 'sub_location_id must be a valid UUID',
  }),
  capacity_business_unit: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'capacity_business_unit must be a number',
    'number.integer': 'capacity_business_unit must be an integer',
    'number.min': 'capacity_business_unit must be at least 0',
  }),
  capacity_location: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'capacity_location must be a number',
    'number.integer': 'capacity_location must be an integer',
    'number.min': 'capacity_location must be at least 0',
  }),
  capacity_sub_location: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'capacity_sub_location must be a number',
    'number.integer': 'capacity_sub_location must be an integer',
    'number.min': 'capacity_sub_location must be at least 0',
  }),
  color: stringOrNull(50).optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  classes: Joi.array().items(priceCardClassSchema).min(1).optional().messages({
    'array.min': 'at least one class is required if classes is provided',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

