import Joi from 'joi';

const numberSchema = Joi.number().integer().positive().messages({
  'number.base': 'Value must be a number',
  'number.integer': 'Value must be an integer',
  'number.positive': 'Value must be a positive number',
});

const decimalSchema = Joi.alternatives()
  .try(
    Joi.number().allow(null).messages({
      'number.base': 'Value must be a number',
    }),
    Joi.string()
      .pattern(/^[-+]?\d+(\.\d+)?$/)
      .allow(null, '')
      .messages({
        'string.pattern.base': 'Must be a valid decimal string',
      })
      .custom(value => {
        if (value === '') {
          return null;
        }
        return value;
      }),
  )
  .messages({
    'alternatives.types': 'Must be a valid number or numeric string',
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
    'string.base': 'Show active only must be a string',
  }),
  is_limited: Joi.string().default(false).messages({
    'string.base': 'Limited view must be a string',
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
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of: created at, updated at, name, code, or active status',
    }),
  is_active: Joi.string().optional(),
  business_unit_id: numberSchema.optional(),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkLocationQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Location IDs must be a comma-separated string',
    'any.required': 'At least one location ID is required',
  }),
});

export const locationIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Location ID must be a number',
    'number.integer': 'Location ID must be an integer',
    'number.positive': 'Location ID must be a positive number',
    'any.required': 'Location ID is required',
  }),
});

export const createLocationBodySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
  name: Joi.string().min(3).max(255).required().messages({
    'string.base': 'Location name must be a string',
    'string.min': 'Location name must be at least 3 characters long',
    'string.max': 'Location name must not exceed 255 characters',
    'any.required': 'Location name is required',
    'string.empty': 'Location name cannot be empty',
  }),
  code: stringOrNull().max(50).optional().messages({
    'string.max': 'Code must not exceed 50 characters',
  }),
  city_id: numberSchema.allow(null).optional().messages({
    'number.base': 'City ID must be a number',
  }),
  country_id: numberSchema.allow(null).optional().messages({
    'number.base': 'Country ID must be a number',
  }),
  timezone_id: numberSchema.allow(null).optional().messages({
    'number.base': 'Timezone ID must be a number',
  }),
  latitude: decimalSchema.optional(),
  longitude: decimalSchema.optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
  tax_type_id: Joi.array().items(numberSchema).optional().messages({
    'array.base': 'Tax type IDs must be an array',
    'array.min': 'At least one tax type ID must be provided',
  }),
  registration_number: stringOrNull().max(255).optional().messages({
    'string.max': 'Registration number must not exceed 255 characters',
  }),
  phone_primary: stringOrNull().max(50).optional().messages({
    'string.max': 'Primary phone must not exceed 50 characters',
  }),
  phone_country_code: stringOrNull().max(10).optional().messages({
    'string.max': 'Phone country code must not exceed 10 characters',
  }),
  email_primary: stringOrNull().max(255).optional().messages({
    'string.max': 'Primary email must not exceed 255 characters',
  }),
  logo_url: stringOrNull().max(255).optional().messages({
    'string.max': 'Logo URL must not exceed 255 characters',
  }),
  description: stringOrNull().max(255).optional().messages({
    'string.max': 'Description must not exceed 255 characters',
  }),
  address_line1: stringOrNull().max(255).optional().messages({
    'string.max': 'Address line must not exceed 255 characters',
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
        ticket_class_id: numberSchema.required().messages({
          'number.base': 'Ticket class ID must be a number',
        }),
        fixed_capacity: Joi.number().integer().min(0).optional().messages({
          'number.base': 'Fixed capacity must be a number',
          'number.integer': 'Fixed capacity must be an integer',
          'number.min': 'Fixed capacity must be at least 0',
        }),
        is_active: Joi.boolean().default(true).messages({
          'boolean.base': 'Active status must be true or false',
        }),
      }),
    )
    .optional()
    .messages({
      'array.base': 'Classes must be an array',
      'array.min': 'At least one class must be provided',
    }),
}).options({ abortEarly: false });

export const updateLocationBodySchema = Joi.object({
  business_unit_id: numberSchema.optional(),
  name: Joi.string().min(3).max(255).optional().messages({
    'string.base': 'Location name must be a string',
    'string.min': 'Location name must be at least 3 characters long',
    'string.max': 'Location name must not exceed 255 characters',
  }),
  code: stringOrNull().max(50).optional().messages({
    'string.max': 'Code must not exceed 50 characters',
  }),
  city_id: numberSchema.allow(null).optional().messages({
    'number.base': 'City ID must be a number',
  }),
  country_id: numberSchema.allow(null).optional().messages({
    'number.base': 'Country ID must be a number',
  }),
  timezone_id: numberSchema.allow(null).optional().messages({
    'number.base': 'Timezone ID must be a number',
  }),
  latitude: decimalSchema.optional(),
  longitude: decimalSchema.optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  tax_type_id: Joi.array().items(numberSchema).optional().messages({
    'array.base': 'Tax type IDs must be an array',
    'array.min': 'At least one tax type ID must be provided',
  }),
  registration_number: stringOrNull().max(255).optional().messages({
    'string.max': 'Registration number must not exceed 255 characters',
  }),
  phone_primary: stringOrNull().max(50).optional().messages({
    'string.max': 'Primary phone must not exceed 50 characters',
  }),
  phone_country_code: stringOrNull().max(10).optional().messages({
    'string.max': 'Phone country code must not exceed 10 characters',
  }),
  email_primary: stringOrNull().max(255).optional().messages({
    'string.max': 'Primary email must not exceed 255 characters',
  }),
  logo_url: stringOrNull().max(255).optional().messages({
    'string.max': 'Logo URL must not exceed 255 characters',
  }),
  description: stringOrNull().max(255).optional().messages({
    'string.max': 'Description must not exceed 255 characters',
  }),
  address_line1: stringOrNull().max(255).optional().messages({
    'string.max': 'Address line must not exceed 255 characters',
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
        ticket_class_id: numberSchema.optional().messages({
          'number.base': 'Ticket class ID must be a number',
        }),
        fixed_capacity: Joi.number().integer().min(0).optional().messages({
          'number.base': 'Fixed capacity must be a number',
          'number.integer': 'Fixed capacity must be an integer',
          'number.min': 'Fixed capacity must be at least 0',
        }),
        is_active: Joi.boolean().default(true).messages({
          'boolean.base': 'Active status must be true or false',
        }),
      }),
    )
    .optional()
    .messages({
      'array.base': 'Classes must be an array',
      'array.min': 'At least one class must be provided',
    }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the location',
  })
  .options({ abortEarly: false });
