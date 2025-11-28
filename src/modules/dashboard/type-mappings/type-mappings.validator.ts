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

const numberOrNull = () =>
  Joi.number()
    .integer()
    .min(0)
    .allow(null)
    .messages({
      'number.base': 'must be a number',
      'number.integer': 'must be an integer',
      'number.min': 'must be at least 0',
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

export const typeMappingIdParamsSchema = Joi.object({
  id: Joi.alternatives()
    .try(
      Joi.string().uuid({ version: 'uuidv4' }).messages({
        'string.guid': 'must be a valid UUID',
      }),
      Joi.string().valid('new')
    )
    .required()
    .messages({
      'any.required': 'type mapping id is required',
      'string.empty': 'type mapping id cannot be empty',
      'alternatives.match': 'type mapping id must be a valid UUID or "new"',
    }),
});

export const getAllTypeMappingsQuerySchema = Joi.object({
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
  sort: Joi.string()
    .valid('created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc', 'capacity:asc', 'capacity:desc')
    .default('created_at:desc')
    .messages({
      'string.base': 'sort must be a string',
      'any.only': 'sort must be one of: created_at, updated_at, capacity',
    }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'is_limited must be a boolean',
  }),
  ticket_type_id: uuidSchema.optional(),
  ticket_class_id: uuidSchema.optional(),
  business_unit_id: uuidSchema.optional(),
  location_id: uuidSchema.optional(),
  sub_location_id: uuidSchema.optional(),
}).options({ abortEarly: false });

export const createTypeMappingBodySchema = Joi.object({
  business_unit_id: Joi.string().uuid().required().messages({
    'string.guid': 'business_unit_id must be a valid UUID',
    'any.required': 'business_unit_id is required',
    'string.empty': 'business_unit_id cannot be empty',
  }),
  location_id: uuidSchema.optional(),
  sub_location_id: uuidSchema.optional(),
  ticket_type_id: Joi.string().uuid().required().messages({
    'string.guid': 'ticket_type_id must be a valid UUID',
    'any.required': 'ticket_type_id is required',
    'string.empty': 'ticket_type_id cannot be empty',
  }),
  ticket_class_id: Joi.string().uuid().required().messages({
    'string.guid': 'ticket_class_id must be a valid UUID',
    'any.required': 'ticket_class_id is required',
    'string.empty': 'ticket_class_id cannot be empty',
  }),
  capacity_business_unit: numberOrNull().optional(),
  capacity_location: numberOrNull().optional(),
  capacity_sub_location: numberOrNull().optional(),
  color: stringOrNull(50).optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateTypeMappingBodySchema = Joi.object({
  business_unit_id: Joi.string().uuid().optional().messages({
    'string.guid': 'business_unit_id must be a valid UUID',
  }),
  location_id: uuidSchema.optional(),
  sub_location_id: uuidSchema.optional(),
  ticket_type_id: Joi.string().uuid().optional().messages({
    'string.guid': 'ticket_type_id must be a valid UUID',
  }),
  ticket_class_id: Joi.string().uuid().optional().messages({
    'string.guid': 'ticket_class_id must be a valid UUID',
  }),
  capacity_business_unit: numberOrNull().optional(),
  capacity_location: numberOrNull().optional(),
  capacity_sub_location: numberOrNull().optional(),
  color: stringOrNull(50).optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

