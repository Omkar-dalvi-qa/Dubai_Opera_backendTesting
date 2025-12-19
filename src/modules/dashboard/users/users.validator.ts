import Joi from 'joi';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .messages({
    'number.base': 'must be a number',
    'number.integer': 'must be an integer',
    'number.positive': 'must be positive',
  });

const nullableNumberSchema = Joi.number()
  .integer()
  .positive()
  .allow(null, '')
  .custom(value => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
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

const dateOrNull = () =>
  Joi.date()
    .allow(null, '')
    .custom(value => {
      if (value === '') {
        return null;
      }
      return value;
    })
    .messages({
      'date.base': 'must be a valid date',
    });

const emailSchema = Joi.string()
  .email()
  .allow(null, '')
  .custom(value => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
    'string.email': 'must be a valid email address',
  });

const mobileSchema = Joi.string()
  .pattern(/^[+]?[(]?[0-9]{1,4}[)]?[-\s.]?[(]?[0-9]{1,4}[)]?[-\s.]?[0-9]{1,9}$/)
  .allow(null, '')
  .custom(value => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
    'string.pattern.base': 'must be a valid phone number',
  });

const passwordSchema = Joi.string().min(8).max(128).messages({
  'string.min': 'password must be at least 8 characters long',
  'string.max': 'password must not exceed 128 characters',
  'string.empty': 'password is required',
});

export const getAllUsersQuerySchema = Joi.object({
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
    'string.base': 'is_all must be a string',
  }),
  sort: Joi.string()
    .valid('created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc', 'username:asc', 'username:desc', 'email:asc', 'email:desc', 'first_name:asc', 'first_name:desc', 'last_name:asc', 'last_name:desc')
    .default('created_at:desc')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, username, email, first_name, last_name',
    }),
  organization_id: nullableNumberSchema.optional(),
  is_active: Joi.string().optional(),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

export const userIdParamsSchema = Joi.object({
  id: numberSchema
    .required()
    .messages({
      'number.base': 'user id must be a number',
      'number.integer': 'user id must be an integer',
      'number.positive': 'user id must be positive',
      'any.required': 'user id is required',
    }),
});

export const createUserBodySchema = Joi.object({
  // organization_id: uuidSchema.required().messages({
  //   'any.required': 'organization_id is required',
  //   'string.empty': 'organization_id cannot be empty',
  // }),
  role_id: numberSchema.required().messages({
    'any.required': 'role_id is required',
  }),
  username: Joi.string().min(3).max(50).required().messages({
    'string.base': 'username must be a string',
    'string.min': 'username must be at least 3 characters long',
    'string.max': 'username must not exceed 50 characters',
    'any.required': 'username is required',
    'string.empty': 'username cannot be empty',
  }),
  password: passwordSchema.required(),
  password_confirm: Joi.string()
    .valid(Joi.ref('password'))
    .required()
    .messages({
      'any.only': 'password_confirm must match password',
      'any.required': 'password_confirm is required',
      'string.empty': 'password_confirm cannot be empty',
    }),
  business_unit_id: Joi.array().items(nullableNumberSchema).optional(),
  location_id: nullableNumberSchema.optional(),
  sub_location_id: nullableNumberSchema.optional(),
  email: emailSchema.optional(),
  mobile: mobileSchema.optional(),
  mobile_country_code: stringOrNull().optional(),
  first_name: stringOrNull().max(100).optional().messages({
    'string.max': 'first_name must not exceed 100 characters',
  }),
  last_name: stringOrNull().max(100).optional().messages({
    'string.max': 'last_name must not exceed 100 characters',
  }),
  date_of_birth: dateOrNull().optional(),
  date_of_joining: dateOrNull().optional(),
  is_verified: Joi.boolean().default(false).messages({
    'boolean.base': 'is_verified must be a boolean',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  gender_id: nullableNumberSchema.optional(),
  employment_type_id: nullableNumberSchema.optional(),
  designation: stringOrNull().optional(),
  employee_id: stringOrNull().optional(),
  department: stringOrNull().optional(),
  address: stringOrNull().optional(),
  city_id: nullableNumberSchema.optional(),
  country_id: nullableNumberSchema.optional(),
  meta: Joi.object().allow(null).optional().messages({
    'object.base': 'meta must be an object',
  }),
  expertise: Joi.array().optional(),
}).options({ abortEarly: false });

export const updateUserBodySchema = Joi.object({
  // organization_id: uuidSchema.optional().messages({
  //   'string.guid': 'organization_id must be a valid UUID',
  // }),
  role_id: numberSchema.optional(),
  username: Joi.string().min(3).max(50).optional().messages({
    'string.base': 'username must be a string',
    'string.min': 'username must be at least 3 characters long',
    'string.max': 'username must not exceed 50 characters',
  }),
  password: passwordSchema.optional(),
  password_confirm: Joi.string()
    .valid(Joi.ref('password'))
    .when('password', {
      is: Joi.exist(),
      then: Joi.required().messages({
        'any.required': 'password_confirm is required when password is provided',
        'any.only': 'password_confirm must match password',
      }),
      otherwise: Joi.optional(),
    })
    .messages({
      'any.only': 'password_confirm must match password',
    }),
  business_unit_id: Joi.array().items(nullableNumberSchema).optional(),
  // location_id: nullableUuidSchema.optional(),
  // sub_location_id: nullableUuidSchema.optional(),
  email: emailSchema.optional(),
  mobile: mobileSchema.optional(),
  mobile_country_code: stringOrNull().optional(),
  first_name: stringOrNull().max(100).optional().messages({
    'string.max': 'first_name must not exceed 100 characters',
  }),
  last_name: stringOrNull().max(100).optional().messages({
    'string.max': 'last_name must not exceed 100 characters',
  }),
  date_of_birth: dateOrNull().optional(),
  date_of_joining: dateOrNull().optional(),
  is_verified: Joi.boolean().optional().messages({
    'boolean.base': 'is_verified must be a boolean',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  gender_id: nullableNumberSchema.optional(),
  employment_type_id: nullableNumberSchema.optional(),
  designation: stringOrNull().optional(),
  employee_id: stringOrNull().optional(),
  department: stringOrNull().optional(),
  address: stringOrNull().optional(),
    city_id: nullableNumberSchema.optional(),
  country_id: nullableNumberSchema.optional(),
  meta: Joi.object().allow(null).optional().messages({
    'object.base': 'meta must be an object',
  }),
  data_scope: Joi.array().items(Joi.object({
    business_unit: numberSchema.required(),
    location: numberSchema.required(),
    sub_location: numberSchema.required(),
  })).optional(),
}).options({ abortEarly: false });

export const updateBookmarkBodySchema = Joi.object({
  bookmarks: Joi.array()
    .items(Joi.string().min(1).required())
    .required()
    .messages({
      'array.base': 'bookmarks must be an array',
      'any.required': 'bookmarks is required',
      'string.base': 'each bookmark must be a string',
      'string.min': 'each bookmark must not be empty',
    }),
}).options({ abortEarly: false });

export const resetPasswordBodySchema = Joi.object({
  password: passwordSchema.required(),
  password_confirm: Joi.string()
    .valid(Joi.ref('password'))
    .required()
    .messages({
      'any.only': 'password_confirm must match password',
      'any.required': 'password_confirm is required',
      'string.empty': 'password_confirm cannot be empty',
    }),
}).options({ abortEarly: false });

