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
    'string.base': 'Instructor role name must be a string',
    'string.min': 'Instructor role name must be at least 1 character long',
    'string.max': 'Instructor role name must not exceed 255 characters',
    'any.required': 'Instructor role name is required',
    'string.empty': 'Instructor role name cannot be empty',
  }),
  description: stringOrNull().max(255).optional().messages({
    'string.max': 'Instructor role description must not exceed 255 characters',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Instructor role is_active must be a boolean',
  }),
});

const instructorRoleUpdateSchema = instructorRoleCreateSchema.keys({
  id: numberSchema.optional().messages({
    'number.base': 'Instructor role id must be a number',
    'number.integer': 'Instructor role id must be an integer',
    'number.positive': 'Instructor role id must be positive',
  }),
});

export const getAllBusinessUnitsQuerySchema = Joi.object({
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
  is_all: Joi.string().default(false).messages({
    'string.base': 'Is All must be a string',
  }),
  is_limited: Joi.string().default(false).messages({
    'string.base': 'Is Limited must be a string',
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
      'string.base': 'Sort By must be a string',
      'any.only': 'Sort By must be one of: Created At, Updated At, Name, Code, Active, Timezone, City, Registration Number',
    }),
  is_active: Joi.string().optional(),
  organization_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Organization ID must be a number',
    'number.integer': 'Organization ID must be an integer',
    'number.positive': 'Organization ID must be positive',
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkBusinessUnitQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

export const businessUnitIdParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'any.required': 'Business Unit ID is required',
  }),
});

export const createBusinessUnitBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 3 characters long',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
    'string.empty': 'Name cannot be empty',
  }),
  code: stringOrNull().max(50).optional().messages({
    'string.max': 'Code must not exceed 50 characters',
  }),
  description: stringOrNull().max(255).optional().messages({
    'string.max': 'Description must not exceed 255 characters',
  }),
  address_line1: stringOrNull().max(255).optional().messages({
    'string.max': 'Address Line 1 must not exceed 255 characters',
  }),
  city_id: numberSchema.optional().messages({
    'number.base': 'City ID must be a number',
  }),
  country_id: numberSchema.optional().messages({
    'number.base': 'Country ID must be a number',
  }),
  timezone_id: numberSchema.optional().messages({
    'number.base': 'Timezone ID must be a number',
  }),
  phone_primary: stringOrNull().min(6).max(15).optional().messages({
    'string.min': 'Phone Primary must be at least 6 characters long',
    'string.max': 'Phone Primary must not exceed 15 characters',
  }),
  phone_country_code: stringOrNull().max(5).optional().messages({
    'string.max': 'Phone Country Code must not exceed 5 characters',
  }),
  has_course: Joi.boolean().default(false).messages({
    'boolean.base': 'Has Course must be a boolean',
  }),
  has_cashcard: Joi.boolean().default(false).messages({
    'boolean.base': 'Has Cashcard must be a boolean',
  }),
  has_event: Joi.boolean().default(false).messages({
    'boolean.base': 'Has Event must be a boolean',
  }),
  is_paylater_allowed: Joi.boolean().default(false).messages({
    'boolean.base': 'Is Paylater Allowed must be a boolean',
  }),
  paymentlink_expire_in_hours: Joi.number().integer().min(1).max(720).default(24).messages({
    'number.base': 'Payment link expire in hours must be a number',
    'number.integer': 'Payment link expire in hours must be an integer',
    'number.min': 'Payment link expire in hours must be at least 1',
    'number.max': 'Payment link expire in hours must not exceed 720',
  }),
  allow_product_grouping: Joi.boolean().default(false).messages({
    'boolean.base': 'Allow product grouping must be a boolean',
  }),
  interval: Joi.number().integer().min(1).max(1440).default(15).optional().messages({
    'number.base': 'interval must be a number',
    'number.integer': 'interval must be an integer (minutes)',
    'number.min': 'interval must be at least 1 minute',
    'number.max': 'interval must not exceed 1440 minutes',
  }),
  opening_hours: Joi.string()
    .pattern(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .allow(null, '')
    .optional()
    .messages({
      'string.pattern.base': 'Opening hours must be in hh:mm format (24h)',
    }),
  closing_hours: Joi.string()
    .pattern(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .allow(null, '')
    .optional()
    .messages({
      'string.pattern.base': 'Closing hours must be in hh:mm format (24h)',
    }),
  is_franchise: Joi.boolean().default(false).messages({
    'boolean.base': 'Is Franchise must be a boolean',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Is Active must be a boolean',
  }),
  roles: Joi.array().items(Joi.number().integer().positive()).required().messages({
    'array.base': 'Roles must be an array',
    'array.min': 'Roles must be at least 1',
    'number.base': 'Roles must be a number',
    'number.integer': 'Roles must be an integer',
    'number.positive': 'Roles must be positive',
  }),
  tax_type_id: Joi.array().items(Joi.number().integer().positive()).optional().messages({
    'array.base': 'Tax type ID must be an array',
    'array.min': 'Tax type ID must be at least 1',
    'number.base': 'Tax type ID must be a number',
    'number.integer': 'Tax type ID must be an integer',
    'number.positive': 'Tax type ID must be positive',
  }),
  logo_url: stringOrNull().max(255).optional().messages({
    'string.max': 'Logo URL must not exceed 255 characters',
  }),
  registration_number: stringOrNull().max(255).optional().messages({
    'string.max': 'Registration number must not exceed 255 characters',
  }),
  email_primary: stringOrNull().max(255).optional().messages({
    'string.max': 'Email primary must not exceed 255 characters',
  }),
  capacity_type: Joi.string().valid('FIXED', 'FLEXIBLE').optional().messages({
    'string.base': 'Capacity type must be a string',
    'string.valid': 'Capacity type must be either FIXED or FLEXIBLE',
  }),
  cumulative_capacity: Joi.number().integer().min(0).optional().messages({
    'number.base': 'Cumulative capacity must be a number',
    'number.integer': 'Cumulative capacity must be an integer',
    'number.min': 'Cumulative capacity must be at least 0',
  }),
  classes: Joi.array()
    .items(
      Joi.object({
        ticket_class_id: Joi.number().integer().positive().required().messages({
          'number.base': 'Ticket Class ID must be a number',
          'number.integer': 'Ticket Class ID must be an integer',
          'number.positive': 'Ticket Class ID must be positive',
          'any.required': 'Ticket Class ID is required',
        }),
        fixed_capacity: Joi.number().integer().min(0).optional().messages({
          'number.base': 'Fixed Capacity must be a number',
          'number.integer': 'Fixed Capacity must be an integer',
          'number.min': 'Fixed Capacity must be at least 0',
        }),
        is_active: Joi.boolean().default(true).messages({
          'boolean.base': 'Is Active must be a boolean',
        }),
      }),
    )
    .optional()
    .messages({
      'array.base': 'Classes must be an array',
      'array.min': 'Classes must be at least 1',
    }),
  instructor_roles: Joi.array()
    .items(instructorRoleCreateSchema)
    .optional()
    .messages({
      'array.base': 'Instructor roles must be an array',
      'array.min': 'Instructor roles must be at least 1',
    }),
})
  .custom((value, helpers) => {
    // If phone_primary is provided, phone_country_code must also be provided
    if (value.phone_primary && !value.phone_country_code) {
      return helpers.error('any.custom', {
        message: 'Phone Country Code is required when Phone Primary is provided',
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
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 3 characters long',
    'string.max': 'Name must not exceed 255 characters',
  }),
  code: stringOrNull().max(50).optional().messages({
    'string.max': 'Code must not exceed 50 characters',
  }),
  description: stringOrNull().max(255).optional().messages({
    'string.max': 'Description must not exceed 255 characters',
  }),
  address_line1: stringOrNull().max(255).optional().messages({
    'string.max': 'Address Line 1 must not exceed 255 characters',
  }),
  city_id: numberSchema.optional().messages({
    'number.base': 'City ID must be a number',
  }),
  country_id: numberSchema.optional().messages({
    'number.base': 'Country ID must be a number',
  }),
  timezone_id: numberSchema.optional().messages({
    'number.base': 'Timezone ID must be a number',
  }),
  phone_primary: stringOrNull().min(6).max(15).optional().messages({
    'string.min': 'Phone Primary must be at least 6 characters long',
    'string.max': 'Phone Primary must not exceed 15 characters',
  }),
  phone_country_code: stringOrNull().max(5).optional().messages({
    'string.max': 'Phone Country Code must not exceed 5 characters',
  }),
  has_course: Joi.boolean().optional().messages({
    'boolean.base': 'Has Course must be a boolean',
  }),
  has_cashcard: Joi.boolean().optional().messages({
    'boolean.base': 'Has Cashcard must be a boolean',
  }),
  has_event: Joi.boolean().optional().messages({
    'boolean.base': 'Has Event must be a boolean',
  }),
  is_paylater_allowed: Joi.boolean().optional().messages({
    'boolean.base': 'Is Paylater Allowed must be a boolean',
  }),
  paymentlink_expire_in_hours: Joi.number().integer().min(1).max(720).optional().messages({
    'number.base': 'Payment link expire in hours must be a number',
    'number.integer': 'Payment link expire in hours must be an integer',
    'number.min': 'Payment link expire in hours must be at least 1',
    'number.max': 'Payment link expire in hours must not exceed 720',
  }),
  allow_product_grouping: Joi.boolean().optional().messages({
    'boolean.base': 'Allow product grouping must be a boolean',
  }),
  interval: Joi.number().integer().min(1).max(1440).optional().messages({
    'number.base': 'interval must be a number',
    'number.integer': 'interval must be an integer (minutes)',
    'number.min': 'interval must be at least 1 minute',
    'number.max': 'interval must not exceed 1440 minutes',
  }),
  opening_hours: Joi.string()
    .pattern(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .allow(null, '')
    .optional()
    .messages({
      'string.pattern.base': 'Opening hours must be in hh:mm format (24h)',
    }),
  closing_hours: Joi.string()
    .pattern(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .allow(null, '')
    .optional()
    .messages({
      'string.pattern.base': 'Closing hours must be in hh:mm format (24h)',
    }),
  is_franchise: Joi.boolean().optional().messages({
    'boolean.base': 'Is Franchise must be a boolean',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Is Active must be a boolean',
  }),
  roles: Joi.array().items(Joi.number().integer().positive()).optional().messages({
    'array.base': 'Roles must be an array',
    'array.min': 'Roles must be at least 1',
    'number.base': 'Roles must be a number',
    'number.integer': 'Roles must be an integer',
    'number.positive': 'Roles must be positive',
  }),
  tax_type_id: Joi.array().items(Joi.number().integer().positive()).optional().messages({
    'array.base': 'Tax Type ID must be an array',
    'array.min': 'Tax Type ID must be at least 1',
    'number.base': 'Tax Type ID must be a number',
    'number.integer': 'Tax Type ID must be an integer',
    'number.positive': 'Tax Type ID must be positive',
  }),
  logo_url: stringOrNull().max(255).optional().messages({
    'string.max': 'Logo URL must not exceed 255 characters',
  }),
  registration_number: stringOrNull().max(255).optional().messages({
    'string.max': 'Registration Number must not exceed 255 characters',
  }),
  email_primary: stringOrNull().max(255).optional().messages({
    'string.max': 'Email Primary must not exceed 255 characters',
  }),
  capacity_type: Joi.string().valid('FIXED', 'FLEXIBLE').optional().messages({
    'string.base': 'Capacity Type must be a string',
    'string.valid': 'Capacity Type must be either FIXED or FLEXIBLE',
  }),
  cumulative_capacity: Joi.number().integer().min(0).optional().messages({
    'number.base': 'Cumulative Capacity must be a number',
    'number.integer': 'Cumulative Capacity must be an integer',
    'number.min': 'Cumulative Capacity must be at least 0',
  }),
  classes: Joi.array()
    .items(
      Joi.object({
        ticket_class_id: Joi.number().integer().positive().required().messages({
          'number.base': 'Ticket Class ID must be a number',
          'number.integer': 'Ticket Class ID must be an integer',
          'number.positive': 'Ticket Class ID must be positive',
          'any.required': 'Ticket Class ID is required',
        }),
        fixed_capacity: Joi.number().integer().min(0).optional().messages({
          'number.base': 'Fixed Capacity must be a number',
          'number.integer': 'Fixed Capacity must be an integer',
          'number.min': 'Fixed Capacity must be at least 0',
        }),
        is_active: Joi.boolean().default(true).messages({
          'boolean.base': 'Is Active must be a boolean',
        }),
      }),
    )
    .optional()
    .messages({
      'array.base': 'Classes must be an array',
      'array.min': 'Classes must be at least 1',
    }),
  instructor_roles: Joi.array()
    .items(instructorRoleUpdateSchema)
    .optional()
    .messages({
      'array.base': 'Instructor Roles must be an array',
      'array.min': 'Instructor Roles must be at least 1',
    }),
})
  .custom((value, helpers) => {
    // If phone_primary is provided, phone_country_code must also be provided
    if (value.phone_primary && !value.phone_country_code) {
      return helpers.error('any.custom', {
        message: 'Phone Country Code is required when Phone Primary is provided',
      });
    }
    return value;
  })
  .messages({
    'any.custom': '{{#message}}',
  })
  .options({ abortEarly: false });

/** Allowed values for `business_unit_setting.setting_key` (matches Prisma enum). */
export const BUSINESS_UNIT_SETTING_KEY_VALUES = [
  'SEAT_LAYOUT_SOCKET',
  'EMAIL_SMTP',
  'NOTIFICATIONS',
  'INTEGRATION_WEBHOOK',
  'PRINTING_DEFAULTS',
  'REPORTING_EXPORT',
] as const;

export const businessUnitSettingKeyParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'any.required': 'Business Unit ID is required',
  }),
  settingKey: Joi.string()
    .valid(...BUSINESS_UNIT_SETTING_KEY_VALUES)
    .required()
    .messages({
      'any.only': 'Invalid setting key',
    }),
});

export const upsertBusinessUnitSettingBodySchema = Joi.object({
  setting_metadata: Joi.alternatives()
    .try(Joi.object(), Joi.array())
    .allow(null)
    .optional(),
  is_active: Joi.boolean().optional(),
}).options({ abortEarly: false, stripUnknown: true });
