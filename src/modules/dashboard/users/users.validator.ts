import Joi from 'joi';

// UUID validation helper (converts empty strings to null)
const uuidSchema = Joi.string()
  .uuid()
  .allow(null, '')
  .custom((value) => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
    'string.guid': 'must be a valid UUID',
  });

// BigInt validation helper (as string since Prisma uses BigInt)
const bigIntSchema = Joi.string()
  .pattern(/^\d+$/)
  .messages({
    'string.pattern.base': 'must be a valid numeric string',
  });

// Email validation (converts empty strings to null)
const emailSchema = Joi.string()
  .email()
  .allow(null, '')
  .custom((value) => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
    'string.email': 'must be a valid email address',
  });

// Mobile validation (basic phone number pattern, converts empty strings to null)
const mobileSchema = Joi.string()
  .pattern(/^[+]?[(]?[0-9]{1,4}[)]?[-\s.]?[(]?[0-9]{1,4}[)]?[-\s.]?[0-9]{1,9}$/)
  .allow(null, '')
  .custom((value) => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
    'string.pattern.base': 'must be a valid phone number',
  });

// Password validation
const passwordSchema = Joi.string().min(8).max(128).messages({
  'string.min': 'password must be at least 8 characters long',
  'string.max': 'password must not exceed 128 characters',
  'string.empty': 'password is required',
});

// Query parameters schema for getAllUsers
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
  is_all: Joi.boolean().default(false).messages({
    'boolean.base': 'is_all must be a boolean',
  }),
  sortBy: Joi.string()
    .valid('created_at', 'updated_at', 'username', 'email', 'first_name', 'last_name')
    .default('created_at')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, username, email, first_name, last_name',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'sortOrder must be a string',
    'any.only': 'sortOrder must be either "asc" or "desc"',
  }),
});

// Params schema for getUserById, updateUser, deleteUser
export const userIdParamsSchema = Joi.object({
  id: uuidSchema.required().messages({
    'any.required': 'user id is required',
    'string.empty': 'user id cannot be empty',
  }),
});

// Body schema for createUser
export const createUserBodySchema = Joi.object({
  organization_id: bigIntSchema.required().messages({
    'any.required': 'organization_id is required',
    'string.empty': 'organization_id cannot be empty',
  }),
  business_unit_id: uuidSchema.optional(),
  location_id: uuidSchema.optional(),
  role_id: uuidSchema.optional(),
  username: Joi.string().min(3).max(50).required().messages({
    'string.base': 'username must be a string',
    'string.min': 'username must be at least 3 characters long',
    'string.max': 'username must not exceed 50 characters',
    'any.required': 'username is required',
    'string.empty': 'username cannot be empty',
  }),
  email: emailSchema.optional(),
  mobile: mobileSchema.optional(),
  first_name: Joi.string().max(100).allow(null, '').optional().messages({
    'string.base': 'first_name must be a string',
    'string.max': 'first_name must not exceed 100 characters',
  }),
  last_name: Joi.string().max(100).allow(null, '').optional().messages({
    'string.base': 'last_name must be a string',
    'string.max': 'last_name must not exceed 100 characters',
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
  is_verified: Joi.boolean().default(false).messages({
    'boolean.base': 'is_verified must be a boolean',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  meta: Joi.object().allow(null).optional().messages({
    'object.base': 'meta must be an object',
  }),
}).options({ abortEarly: false });

// Body schema for updateUser
export const updateUserBodySchema = Joi.object({
  organization_id: bigIntSchema.optional().messages({
    'string.pattern.base': 'organization_id must be a valid numeric string',
  }),
  business_unit_id: uuidSchema.optional(),
  location_id: uuidSchema.optional(),
  role_id: uuidSchema.optional(),
  username: Joi.string().min(3).max(50).optional().messages({
    'string.base': 'username must be a string',
    'string.min': 'username must be at least 3 characters long',
    'string.max': 'username must not exceed 50 characters',
  }),
  email: emailSchema.optional(),
  mobile: mobileSchema.optional(),
  first_name: Joi.string().max(100).allow(null, '').optional().messages({
    'string.base': 'first_name must be a string',
    'string.max': 'first_name must not exceed 100 characters',
  }),
  last_name: Joi.string().max(100).allow(null, '').optional().messages({
    'string.base': 'last_name must be a string',
    'string.max': 'last_name must not exceed 100 characters',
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
  is_verified: Joi.boolean().optional().messages({
    'boolean.base': 'is_verified must be a boolean',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  meta: Joi.object().allow(null).optional().messages({
    'object.base': 'meta must be an object',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

