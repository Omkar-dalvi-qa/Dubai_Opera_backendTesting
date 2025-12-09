import Joi from 'joi';

const uuidSchema = Joi.string().uuid({ version: 'uuidv4' }).messages({
  'string.guid': 'must be a valid UUID',
});

const decimalSchema = Joi.alternatives()
  .try(
    Joi.number().allow(null).messages({
      'number.base': 'must be a number',
    }),
    Joi.string()
      .pattern(/^[-+]?\d+(\.\d+)?$/)
      .allow(null, '')
      .messages({
        'string.pattern.base': 'must be a valid decimal string',
      })
      .custom(value => {
        if (value === '') {
          return null;
        }
        return value;
      }),
  )
  .messages({
    'alternatives.types': 'must be a valid number or numeric string',
  });

const stringOrNull = () =>
  Joi.string()
    .allow(null, '')
    .custom(value => {
      if (value === '') {
        return null;
      }
      return value;
    });

export const getAllLocationsQuerySchema = Joi.object({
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
  is_all: Joi.string().default(false).messages({
    'string.base': 'is_all must be a string',
  }),
  is_limited: Joi.string().default(false).messages({
    'string.base': 'is_limited must be a string',
  }),
  sort: Joi.string()
    .valid(
      'created_at:asc',
      'created_at:desc',
      'updated_at:asc',
      'updated_at:desc',
      'name:asc',
      'name:desc',
      'code:asc',
      'code:desc',
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, name, code',
    }),
  is_active: Joi.string().optional(),
  business_unit_id: uuidSchema.optional(),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

export const locationIdParamsSchema = Joi.object({
  id: Joi.alternatives().try(uuidSchema, Joi.string().valid('new')).required().messages({
    'any.required': 'location id is required',
    'string.empty': 'location id cannot be empty',
    'alternatives.match': 'location id must be a valid UUID or "new"',
  }),
});

export const createLocationBodySchema = Joi.object({
  business_unit_id: uuidSchema.required().messages({
    'any.required': 'business_unit_id is required',
    'string.empty': 'business_unit_id cannot be empty',
  }),
  name: Joi.string().min(3).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  code: stringOrNull().max(50).optional().messages({
    'string.max': 'code must not exceed 50 characters',
  }),
  city_id: uuidSchema.optional().messages({
    'string.guid': 'city_id must be a valid UUID',
  }),
  country_id: uuidSchema.optional().messages({
    'string.guid': 'country_id must be a valid UUID',
  }),
  timezone_id: uuidSchema.optional().messages({
    'string.guid': 'timezone_id must be a valid UUID',
  }),
  latitude: decimalSchema.optional(),
  longitude: decimalSchema.optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  tax_type_id: Joi.array().items(uuidSchema).optional().messages({
    'array.base': 'tax_type_id must be an array',
    'array.min': 'tax_type_id must be at least 1',
  }),
  registration_number: stringOrNull().max(255).optional().messages({
    'string.max': 'registration_number must not exceed 255 characters',
  }),
  phone_primary: stringOrNull().max(50).optional().messages({
    'string.max': 'phone_primary must not exceed 50 characters',
  }),
  email_primary: stringOrNull().max(255).optional().messages({
    'string.max': 'email_primary must not exceed 255 characters',
  }),
  logo_url: stringOrNull().max(255).optional().messages({
    'string.max': 'logo_url must not exceed 255 characters',
  }),
  description: stringOrNull().max(255).optional().messages({
    'string.max': 'description must not exceed 255 characters',
  }),
  address_line1: stringOrNull().max(255).optional().messages({
    'string.max': 'address_line1 must not exceed 255 characters',
  }),
  capacity_type: Joi.string().valid('FIXED', 'FLEXIBLE').optional().messages({
    'string.base': 'capacity_type must be a string',
    'string.valid': 'capacity_type must be either FIXED or FLEXIBLE',
  }),
  cumulative_capacity: Joi.number().integer().min(0).optional().messages({
    'number.base': 'cumulative_capacity must be a number',
    'number.integer': 'cumulative_capacity must be an integer',
    'number.min': 'cumulative_capacity must be at least 0',
  }),
  classes: Joi.array()
    .items(
      Joi.object({
        ticket_class_id: uuidSchema.required().messages({
          'string.guid': 'ticket_class_id must be a valid UUID',
        }),
        fixed_capacity: Joi.number().integer().min(0).optional().messages({
          'number.base': 'fixed_capacity must be a number',
          'number.integer': 'fixed_capacity must be an integer',
          'number.min': 'fixed_capacity must be at least 0',
        }),
        is_active: Joi.boolean().default(true).messages({
          'boolean.base': 'is_active must be a boolean',
        }),
      }),
    )
    .optional()
    .messages({
      'array.base': 'classes must be an array',
      'array.min': 'classes must be at least 1',
    }),
}).options({ abortEarly: false });

export const updateLocationBodySchema = Joi.object({
  business_unit_id: uuidSchema.optional(),
  name: Joi.string().min(3).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  code: stringOrNull().max(50).optional().messages({
    'string.max': 'code must not exceed 50 characters',
  }),
  city_id: uuidSchema.optional().messages({
    'string.guid': 'city_id must be a valid UUID',
  }),
  country_id: uuidSchema.optional().messages({
    'string.guid': 'country_id must be a valid UUID',
  }),
  timezone_id: uuidSchema.optional().messages({
    'string.guid': 'timezone_id must be a valid UUID',
  }),
  latitude: decimalSchema.optional(),
  longitude: decimalSchema.optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  tax_type_id: Joi.array().items(uuidSchema).optional().messages({
    'array.base': 'tax_type_id must be an array',
    'array.min': 'tax_type_id must be at least 1',
  }),
  registration_number: stringOrNull().max(255).optional().messages({
    'string.max': 'registration_number must not exceed 255 characters',
  }),
  phone_primary: stringOrNull().max(50).optional().messages({
    'string.max': 'phone_primary must not exceed 50 characters',
  }),
  email_primary: stringOrNull().max(255).optional().messages({
    'string.max': 'email_primary must not exceed 255 characters',
  }),
  logo_url: stringOrNull().max(255).optional().messages({
    'string.max': 'logo_url must not exceed 255 characters',
  }),
  description: stringOrNull().max(255).optional().messages({
    'string.max': 'description must not exceed 255 characters',
  }),
  address_line1: stringOrNull().max(255).optional().messages({
    'string.max': 'address_line1 must not exceed 255 characters',
  }),
  capacity_type: Joi.string().valid('FIXED', 'FLEXIBLE').optional().messages({
    'string.base': 'capacity_type must be a string',
    'string.valid': 'capacity_type must be either FIXED or FLEXIBLE',
  }),
  cumulative_capacity: Joi.number().integer().min(0).optional().messages({
    'number.base': 'cumulative_capacity must be a number',
    'number.integer': 'cumulative_capacity must be an integer',
    'number.min': 'cumulative_capacity must be at least 0',
  }),
  classes: Joi.array()
    .items(
      Joi.object({
        ticket_class_id: uuidSchema.required().messages({
          'string.guid': 'ticket_class_id must be a valid UUID',
        }),
        fixed_capacity: Joi.number().integer().min(0).optional().messages({
          'number.base': 'fixed_capacity must be a number',
          'number.integer': 'fixed_capacity must be an integer',
          'number.min': 'fixed_capacity must be at least 0',
        }),
        is_active: Joi.boolean().default(true).messages({
          'boolean.base': 'is_active must be a boolean',
        }),
      }),
    )
    .optional()
    .messages({
      'array.base': 'classes must be an array',
      'array.min': 'classes must be at least 1',
    }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });
