import Joi from 'joi';

const numberSchema = Joi.number().integer().positive().messages({
  'number.base': 'Value must be a number',
  'number.integer': 'Value must be an integer',
  'number.positive': 'Value must be a positive number',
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

const baseCurrencySchema = Joi.string()
  .length(3)
  .uppercase()
  .allow(null, '')
  .custom(value => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
    'string.length': 'Base currency must be exactly 3 characters',
  });

export const organizationIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Organization ID must be a number',
    'number.integer': 'Organization ID must be an integer',
    'number.positive': 'Organization ID must be a positive number',
    'any.required': 'Organization ID is required',
  }),
});

export const getAllOrganizationsQuerySchema = Joi.object({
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
  is_all: Joi.boolean().default(false).messages({
    'boolean.base': 'Show active only must be true or false',
  }),
  sortBy: Joi.string()
    .valid('created_at', 'updated_at', 'name', 'code')
    .default('created_at')
    .messages({
      'string.base': 'Sort field must be a string',
      'any.only': 'Sort field must be one of: created at, updated at, name, or code',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'Sort order must be a string',
    'any.only': 'Sort order must be either ascending or descending',
  }),
}).options({ abortEarly: false });

export const createOrganizationBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).required().messages({
    'string.base': 'Organization name must be a string',
    'string.min': 'Organization name must be at least 3 characters long',
    'string.max': 'Organization name must not exceed 255 characters',
    'any.required': 'Organization name is required',
    'string.empty': 'Organization name cannot be empty',
  }),
  code: stringOrNull().max(50).optional().messages({
    'string.max': 'Code must not exceed 50 characters',
  }),
  registration_number: stringOrNull().max(255).optional().messages({
    'string.max': 'Registration number must not exceed 255 characters',
  }),
  description: stringOrNull().optional(),
  logo_url: stringOrNull().optional(),
  base_currency: baseCurrencySchema.optional(),
  timezone_id: numberSchema.allow(null).optional().messages({
    'number.base': 'Timezone ID must be a number',
  }),
  timezone: stringOrNull().max(100).optional().messages({
    'string.max': 'Timezone must not exceed 100 characters',
  }),
  address_line1: stringOrNull().max(255).optional().messages({
    'string.max': 'Address line must not exceed 255 characters',
  }),
  phone_primary: stringOrNull().max(50).optional().messages({
    'string.max': 'Primary phone must not exceed 50 characters',
  }),
  email_primary: stringOrNull().email().max(255).optional().messages({
    'string.email': 'Primary email must be a valid email address',
    'string.max': 'Primary email must not exceed 255 characters',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
  has_fnb: Joi.boolean().optional().messages({
    'boolean.base': 'Food and beverage flag must be true or false',
  }),
  has_event: Joi.boolean().optional().messages({
    'boolean.base': 'Events flag must be true or false',
  }),
  has_course: Joi.boolean().optional().messages({
    'boolean.base': 'Courses flag must be true or false',
  }),
  has_cashcard: Joi.boolean().optional().messages({
    'boolean.base': 'Cash card flag must be true or false',
  }),
}).options({ abortEarly: false });

export const updateOrganizationBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).optional().messages({
    'string.base': 'Organization name must be a string',
    'string.min': 'Organization name must be at least 3 characters long',
    'string.max': 'Organization name must not exceed 255 characters',
  }),
  code: stringOrNull().max(50).optional().messages({
    'string.max': 'Code must not exceed 50 characters',
  }),
  registration_number: stringOrNull().max(255).optional().messages({
    'string.max': 'Registration number must not exceed 255 characters',
  }),
  description: stringOrNull().optional(),
  logo_url: stringOrNull().optional(),
  base_currency: baseCurrencySchema.optional(),
  timezone_id: numberSchema.allow(null).optional().messages({
    'number.base': 'Timezone ID must be a number',
  }),
  timezone: stringOrNull().max(100).optional().messages({
    'string.max': 'Timezone must not exceed 100 characters',
  }),
  address_line1: stringOrNull().max(255).optional().messages({
    'string.max': 'Address line must not exceed 255 characters',
  }),
  phone_primary: stringOrNull().max(50).optional().messages({
    'string.max': 'Primary phone must not exceed 50 characters',
  }),
  email_primary: stringOrNull().email().max(255).optional().messages({
    'string.email': 'Primary email must be a valid email address',
    'string.max': 'Primary email must not exceed 255 characters',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  has_fnb: Joi.boolean().optional().messages({
    'boolean.base': 'Food and beverage flag must be true or false',
  }),
  has_event: Joi.boolean().optional().messages({
    'boolean.base': 'Events flag must be true or false',
  }),
  has_course: Joi.boolean().optional().messages({
    'boolean.base': 'Courses flag must be true or false',
  }),
  has_cashcard: Joi.boolean().optional().messages({
    'boolean.base': 'Cash card flag must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the organization',
  })
  .options({ abortEarly: false });
