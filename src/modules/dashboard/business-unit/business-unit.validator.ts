import Joi from 'joi';

export const numberSchema = Joi.number().integer().positive().messages({
  'number.base': 'must be a number',
  'number.integer': 'must be an integer',
  'number.positive': 'must be positive',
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

const instructorRoleCreateSchema = Joi.object({
  name: Joi.string().trim().min(1).max(255).required().messages({
    'string.base': 'instructor role name must be a string',
    'string.min': 'instructor role name must be at least 1 character long',
    'string.max': 'instructor role name must not exceed 255 characters',
    'any.required': 'instructor role name is required',
    'string.empty': 'instructor role name cannot be empty',
  }),
  description: stringOrNull().max(255).optional().messages({
    'string.max': 'instructor role description must not exceed 255 characters',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'instructor role is_active must be a boolean',
  }),
});

const instructorRoleUpdateSchema = instructorRoleCreateSchema.keys({
  id: numberSchema.optional().messages({
    'number.base': 'instructor role id must be a number',
    'number.integer': 'instructor role id must be an integer',
    'number.positive': 'instructor role id must be positive',
  }),
});

export const getAllBusinessUnitsQuerySchema = Joi.object({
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
      'is_active:asc',
      'is_active:desc',
      'timezone:asc',
      'timezone:desc',
      'city:asc',
      'city:desc',
      'registration_number:asc',
      'registration_number:desc',
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, name, code, is_active, timezone, city, registration_number',
    }),
  is_active: Joi.string().optional(),
  organization_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'organization_id must be a number',
    'number.integer': 'organization_id must be an integer',
    'number.positive': 'organization_id must be positive',
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

export const businessUnitIdParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'any.required': 'business_unit id is required',
  }),
});

export const createBusinessUnitBodySchema = Joi.object({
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
  description: stringOrNull().max(255).optional().messages({
    'string.max': 'description must not exceed 255 characters',
  }),
  address_line1: stringOrNull().max(255).optional().messages({
    'string.max': 'address_line1 must not exceed 255 characters',
  }),
  city_id: numberSchema.optional().messages({
    'number.base': 'city_id must be a number',
  }),
  country_id: numberSchema.optional().messages({
    'number.base': 'country_id must be a number',
  }),
  timezone_id: numberSchema.optional().messages({
    'number.base': 'timezone_id must be a number',
  }),
  phone_primary: stringOrNull().min(6).max(15).optional().messages({
    'string.min': 'phone_primary must be at least 6 characters long',
    'string.max': 'phone_primary must not exceed 15 characters',
  }),
  phone_country_code: stringOrNull().max(5).optional().messages({
    'string.max': 'phone_country_code must not exceed 5 characters',
  }),
  has_course: Joi.boolean().default(false).messages({
    'boolean.base': 'has_course must be a boolean',
  }),
  is_franchise: Joi.boolean().default(false).messages({
    'boolean.base': 'is_franchise must be a boolean',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  roles: Joi.array().items(Joi.number().integer().positive()).required().messages({
    'array.base': 'roles must be an array',
    'array.min': 'roles must be at least 1',
    'number.base': 'roles must be a number',
    'number.integer': 'roles must be an integer',
    'number.positive': 'roles must be positive',
  }),
  tax_type_id: Joi.array().items(Joi.number().integer().positive()).optional().messages({
    'array.base': 'tax_type_id must be an array',
    'array.min': 'tax_type_id must be at least 1',
    'number.base': 'tax_type_id must be a number',
    'number.integer': 'tax_type_id must be an integer',
    'number.positive': 'tax_type_id must be positive',
  }),
  logo_url: stringOrNull().max(255).optional().messages({
    'string.max': 'logo_url must not exceed 255 characters',
  }),
  registration_number: stringOrNull().max(255).optional().messages({
    'string.max': 'registration_number must not exceed 255 characters',
  }),
  email_primary: stringOrNull().max(255).optional().messages({
    'string.max': 'email_primary must not exceed 255 characters',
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
        ticket_class_id: Joi.number().integer().positive().required().messages({
          'number.base': 'ticket_class_id must be a number',
          'number.integer': 'ticket_class_id must be an integer',
          'number.positive': 'ticket_class_id must be positive',
          'any.required': 'ticket_class_id is required',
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
  instructor_roles: Joi.array()
    .items(instructorRoleCreateSchema)
    .optional()
    .messages({
      'array.base': 'instructor_roles must be an array',
      'array.min': 'instructor_roles must be at least 1',
    }),
})
  .custom((value, helpers) => {
    // If phone_primary is provided, phone_country_code must also be provided
    if (value.phone_primary && !value.phone_country_code) {
      return helpers.error('any.custom', {
        message: 'phone_country_code is required when phone_primary is provided',
      });
    }
    return value;
  })
  .messages({
    'any.custom': '{{#message}}',
  })
  .options({ abortEarly: false });

export const updateBusinessUnitBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  code: stringOrNull().max(50).optional().messages({
    'string.max': 'code must not exceed 50 characters',
  }),
  description: stringOrNull().max(255).optional().messages({
    'string.max': 'description must not exceed 255 characters',
  }),
  address_line1: stringOrNull().max(255).optional().messages({
    'string.max': 'address_line1 must not exceed 255 characters',
  }),
  city_id: numberSchema.optional().messages({
    'number.base': 'city_id must be a number',
  }),
  country_id: numberSchema.optional().messages({
    'number.base': 'country_id must be a number',
  }),
  timezone_id: numberSchema.optional().messages({
    'number.base': 'timezone_id must be a number',
  }),
  phone_primary: stringOrNull().min(6).max(15).optional().messages({
    'string.min': 'phone_primary must be at least 6 characters long',
    'string.max': 'phone_primary must not exceed 15 characters',
  }),
  phone_country_code: stringOrNull().max(5).optional().messages({
    'string.max': 'phone_country_code must not exceed 5 characters',
  }),
  has_course: Joi.boolean().optional().messages({
    'boolean.base': 'has_course must be a boolean',
  }),
  is_franchise: Joi.boolean().optional().messages({
    'boolean.base': 'is_franchise must be a boolean',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  roles: Joi.array().items(Joi.number().integer().positive()).optional().messages({
    'array.base': 'roles must be an array',
    'array.min': 'roles must be at least 1',
    'number.base': 'roles must be a number',
    'number.integer': 'roles must be an integer',
    'number.positive': 'roles must be positive',
  }),
  tax_type_id: Joi.array().items(Joi.number().integer().positive()).optional().messages({
    'array.base': 'tax_type_id must be an array',
    'array.min': 'tax_type_id must be at least 1',
    'number.base': 'tax_type_id must be a number',
    'number.integer': 'tax_type_id must be an integer',
    'number.positive': 'tax_type_id must be positive',
  }),
  logo_url: stringOrNull().max(255).optional().messages({
    'string.max': 'logo_url must not exceed 255 characters',
  }),
  registration_number: stringOrNull().max(255).optional().messages({
    'string.max': 'registration_number must not exceed 255 characters',
  }),
  email_primary: stringOrNull().max(255).optional().messages({
    'string.max': 'email_primary must not exceed 255 characters',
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
        ticket_class_id: Joi.number().integer().positive().required().messages({
          'number.base': 'ticket_class_id must be a number',
          'number.integer': 'ticket_class_id must be an integer',
          'number.positive': 'ticket_class_id must be positive',
          'any.required': 'ticket_class_id is required',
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
  instructor_roles: Joi.array()
    .items(instructorRoleUpdateSchema)
    .optional()
    .messages({
      'array.base': 'instructor_roles must be an array',
      'array.min': 'instructor_roles must be at least 1',
    }),
})
  .custom((value, helpers) => {
    // If phone_primary is provided, phone_country_code must also be provided
    if (value.phone_primary && !value.phone_country_code) {
      return helpers.error('any.custom', {
        message: 'phone_country_code is required when phone_primary is provided',
      });
    }
    return value;
  })
  .messages({
    'any.custom': '{{#message}}',
  })
  .options({ abortEarly: false });
