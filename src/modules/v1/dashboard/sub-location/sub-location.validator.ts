import Joi from 'joi';

const numberSchema = Joi.number().integer().positive().messages({
  'number.base': 'Must be a number',
  'number.integer': 'Must be an integer',
  'number.positive': 'Must be a positive number',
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
export const getAllSubLocationsQuerySchema = Joi.object({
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
      'is_active:asc',
      'is_active:desc',
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of: created_at, updated_at, name, is_active',
    }),
  is_active: Joi.string().optional(),
  location_id: numberSchema.optional().messages({
    'number.base': 'Location ID must be a number',
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkSubLocationQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Sub location IDs must be a comma-separated string',
    'any.required': 'At least one sub location ID is required',
  }),
});

export const subLocationIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Sub location ID must be a number',
    'number.integer': 'Sub location ID must be an integer',
    'number.positive': 'Sub location ID must be a positive number',
    'any.required': 'Sub location ID is required',
  }),
});

export const createSubLocationBodySchema = Joi.object({
  location_id: numberSchema.required().messages({
    'any.required': 'Location ID is required',
    'number.base': 'Location ID must be a number',
  }),
  name: Joi.string().min(3).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 3 characters',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
    'string.empty': 'Name cannot be empty',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
  code: stringOrNull().max(50).optional().messages({
    'string.max': 'Code must not exceed 50 characters',
  }),
  description: stringOrNull().max(255).optional().messages({
    'string.max': 'Description must not exceed 255 characters',
  }),
  registration_number: stringOrNull().max(50).optional().messages({
    'string.max': 'Registration number must not exceed 50 characters',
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
      'array.min': 'Classes must have at least 1 item',
    }),
}).options({ abortEarly: false });

export const updateSubLocationBodySchema = Joi.object({
  location_id: numberSchema.optional().messages({
    'number.base': 'Location ID must be a number',
  }),
  name: Joi.string().min(3).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 3 characters',
    'string.max': 'Name must not exceed 255 characters',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  code: stringOrNull().max(50).optional().messages({
    'string.max': 'Code must not exceed 50 characters',
  }),
  description: stringOrNull().max(255).optional().messages({
    'string.max': 'Description must not exceed 255 characters',
  }),
  registration_number: stringOrNull().max(50).optional().messages({
    'string.max': 'Registration number must not exceed 50 characters',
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
      'array.min': 'Classes must have at least 1 item',
    }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the sub location',
  })
  .options({ abortEarly: false });
