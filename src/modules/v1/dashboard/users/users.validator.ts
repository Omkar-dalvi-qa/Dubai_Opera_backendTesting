import Joi from 'joi';

const numberSchema = Joi.number().integer().positive().messages({
  'number.base': 'Must be a number',
  'number.integer': 'Must be an integer',
  'number.positive': 'Must be a positive number',
});

const nullableNumberSchema = Joi.number()
  .integer()
  .min(0)
  .allow(null, '')
  .custom(value => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
    'number.base': 'Must be a number',
    'number.integer': 'Must be an integer',
    'number.min': 'Must be 0 or greater',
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
      'date.base': 'Must be a valid date',
    });

const timeStringOrNull = () =>
  Joi.string()
    .pattern(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/)
    .allow(null, '')
    .custom(value => {
      if (value === '') {
        return null;
      }
      return value;
    })
    .messages({
      'string.pattern.base': 'Must be a valid time in HH:MM format (e.g., 09:30)',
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
    'string.email': 'Must be a valid email address',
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
    'string.pattern.base': 'Must be a valid phone number',
  });

/** Uppercase, lowercase, digit, and non-alphanumeric (special) character; 8–128 chars */
const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])[\S]{8,128}$/;

const passwordSchema = Joi.string()
  .min(8)
  .max(128)
  .pattern(STRONG_PASSWORD_REGEX)
  .messages({
    'string.min': 'Password must be at least 8 characters',
    'string.max': 'Password must not exceed 128 characters',
    'string.empty': 'Password is required',
    'string.pattern.base':
      'Password must include at least one uppercase letter, one lowercase letter, one number, one special character, and no spaces',
  });

export const getAllUsersQuerySchema = Joi.object({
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
      'username:asc',
      'username:desc',
      'email:asc',
      'email:desc',
      'first_name:asc',
      'first_name:desc',
      'last_name:asc',
      'last_name:desc',
      'mobile:asc',
      'mobile:desc',
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only':
        'Sort must be one of: created_at, updated_at, username, email, first_name, last_name, mobile',
    }),
  organization_id: nullableNumberSchema.optional(),
  is_active: Joi.string().optional(),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkUserQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'User IDs must be a comma-separated string',
    'any.required': 'At least one user ID is required',
  }),
});

export const userIdParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'number.base': 'User ID must be a number',
    'number.integer': 'User ID must be an integer',
    'number.positive': 'User ID must be a positive number',
    'any.required': 'User ID is required',
  }),
});

export const createUserBodySchema = Joi.object({
  role_id: numberSchema.required().messages({
    'any.required': 'Role is required',
  }),
  username: Joi.string().min(3).max(50).required().messages({
    'string.base': 'Username must be a string',
    'string.min': 'Username must be at least 3 characters',
    'string.max': 'Username must not exceed 50 characters',
    'any.required': 'Username is required',
    'string.empty': 'Username cannot be empty',
  }),
  password: passwordSchema.required(),
  password_confirm: Joi.string().valid(Joi.ref('password')).required().messages({
    'any.only': 'Password confirmation must match password',
    'any.required': 'Password confirmation is required',
    'string.empty': 'Password confirmation cannot be empty',
  }),
  business_unit_id: Joi.array().items(nullableNumberSchema).optional(),
  location_id: nullableNumberSchema.optional(),
  sub_location_id: nullableNumberSchema.optional(),
  email: emailSchema.optional(),
  mobile: mobileSchema.optional(),
  mobile_country_code: stringOrNull().optional(),
  first_name: stringOrNull().max(100).optional().messages({
    'string.max': 'First name must not exceed 100 characters',
  }),
  last_name: stringOrNull().max(100).optional().messages({
    'string.max': 'Last name must not exceed 100 characters',
  }),
  date_of_birth: dateOrNull().optional(),
  date_of_joining: dateOrNull().optional(),
  is_verified: Joi.boolean().default(false).messages({
    'boolean.base': 'Verified status must be true or false',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
  is_instructor: Joi.boolean().default(false).messages({
    'boolean.base': 'Instructor must be true or false',
  }),
  is_pos_user: Joi.boolean().default(false).messages({
    'boolean.base': 'POS user must be true or false',
  }),
  is_supervisor: Joi.boolean().default(false).messages({
    'boolean.base': 'Supervisor must be true or false',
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
    'object.base': 'Meta must be an object',
  }),
  expertise: Joi.array().optional(),
  data_scope: Joi.array()
    .items(
      Joi.object({
        business_unit: numberSchema.required(),
        location: numberSchema.optional().allow(null),
        sub_location: numberSchema.optional().allow(null),
      }),
    )
    .optional(),
  // instructor fields
  instructor_business_unit_id: nullableNumberSchema.optional(),
  phone: stringOrNull().optional(),
  bio: stringOrNull().optional(),
  image_url: stringOrNull().uri().optional().messages({
    'string.uri': 'Image URL must be a valid URL',
  }),
  location: stringOrNull().optional(),
  linkedin_url: stringOrNull().uri().optional().messages({
    'string.uri': 'LinkedIn URL must be a valid URL',
  }),
  twitter_url: stringOrNull().uri().optional().messages({
    'string.uri': 'Twitter URL must be a valid URL',
  }),
  github_url: stringOrNull().uri().optional().messages({
    'string.uri': 'GitHub URL must be a valid URL',
  }),
  website_url: stringOrNull().uri().optional().messages({
    'string.uri': 'Website URL must be a valid URL',
  }),
  years_experience: nullableNumberSchema.optional(),
  languages: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'Languages must be an array',
    'string.base': 'Each language must be a string',
  }),
  sort_order_skills: nullableNumberSchema.optional(),
  sort_order_education: nullableNumberSchema.optional(),
  sort_order_certifications: nullableNumberSchema.optional(),
  sort_order_work_experience: nullableNumberSchema.optional(),
  shift_start_time: timeStringOrNull().optional(),
  shift_end_time: timeStringOrNull().optional(),
  // instructor-related arrays
  instructor_skills: Joi.array()
    .items(
      Joi.object({
        name: Joi.string().required().messages({
          'string.base': 'Skill name must be a string',
          'any.required': 'Skill name is required',
        }),
        description: stringOrNull().optional(),
        level: stringOrNull().optional(),
        sort_order: nullableNumberSchema.optional(),
      }),
    )
    .optional(),
  instructor_educations: Joi.array()
    .items(
      Joi.object({
        school_name: Joi.string().required().messages({
          'string.base': 'School name must be a string',
          'any.required': 'School name is required',
        }),
        degree: stringOrNull().optional(),
        field_of_study: stringOrNull().optional(),
        start_date: dateOrNull().optional(),
        end_date: dateOrNull().optional(),
        sort_order: nullableNumberSchema.optional(),
      }),
    )
    .optional(),
  instructor_certifications: Joi.array()
    .items(
      Joi.object({
        name: Joi.string().required().messages({
          'string.base': 'Certification name must be a string',
          'any.required': 'Certification name is required',
        }),
        description: stringOrNull().optional(),
        url: stringOrNull().uri().optional().messages({
          'string.uri': 'Certification URL must be a valid URL',
        }),
        expiration_date: dateOrNull().optional(),
        issue_date: dateOrNull().optional(),
        sort_order: nullableNumberSchema.optional(),
      }),
    )
    .optional(),
  instructor_work_experiences: Joi.array()
    .items(
      Joi.object({
        company_name: Joi.string().required().messages({
          'string.base': 'Company name must be a string',
          'any.required': 'Company name is required',
        }),
        position: stringOrNull().optional(),
        start_date: dateOrNull().optional(),
        end_date: dateOrNull().optional(),
        description: Joi.array().items(Joi.string()).optional().messages({
          'array.base': 'Description must be an array',
          'string.base': 'Each description item must be a string',
        }),
        sort_order: nullableNumberSchema.optional(),
      }),
    )
    .optional(),
}).options({ abortEarly: false });

export const updateUserBodySchema = Joi.object({
  role_id: numberSchema.optional(),
  username: Joi.string().min(3).max(50).optional().messages({
    'string.base': 'Username must be a string',
    'string.min': 'Username must be at least 3 characters',
    'string.max': 'Username must not exceed 50 characters',
  }),
  password: passwordSchema.optional(),
  password_confirm: Joi.string()
    .valid(Joi.ref('password'))
    .when('password', {
      is: Joi.exist(),
      then: Joi.required().messages({
        'any.required': 'Password confirmation is required when password is provided',
        'any.only': 'Password confirmation must match password',
      }),
      otherwise: Joi.optional(),
    })
    .messages({
      'any.only': 'Password confirmation must match password',
    }),
  business_unit_id: Joi.array().items(nullableNumberSchema).optional(),

  email: emailSchema.optional(),
  mobile: mobileSchema.optional(),
  mobile_country_code: stringOrNull().optional(),
  first_name: stringOrNull().max(100).optional().messages({
    'string.max': 'First name must not exceed 100 characters',
  }),
  last_name: stringOrNull().max(100).optional().messages({
    'string.max': 'Last name must not exceed 100 characters',
  }),
  date_of_birth: dateOrNull().optional(),
  date_of_joining: dateOrNull().optional(),
  is_verified: Joi.boolean().optional().messages({
    'boolean.base': 'Verified status must be true or false',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  is_instructor: Joi.boolean().optional().messages({
    'boolean.base': 'Instructor must be true or false',
  }),
  is_pos_user: Joi.boolean().optional().messages({
    'boolean.base': 'POS user must be true or false',
  }),
  is_supervisor: Joi.boolean().optional().messages({
    'boolean.base': 'Supervisor must be true or false',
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
    'object.base': 'Meta must be an object',
  }),
  data_scope: Joi.array()
    .items(
      Joi.object({
        business_unit: numberSchema.required(),
        location: numberSchema.optional().allow(null),
        sub_location: numberSchema.optional().allow(null),
      }),
    )
    .optional(),
  // instructor fields
  instructor_business_unit_id: nullableNumberSchema.optional(),
  phone: stringOrNull().optional(),
  bio: stringOrNull().optional(),
  image_url: stringOrNull().uri().optional().messages({
    'string.uri': 'Image URL must be a valid URL',
  }),
  location: stringOrNull().optional(),
  linkedin_url: stringOrNull().uri().optional().messages({
    'string.uri': 'LinkedIn URL must be a valid URL',
  }),
  twitter_url: stringOrNull().uri().optional().messages({
    'string.uri': 'Twitter URL must be a valid URL',
  }),
  github_url: stringOrNull().uri().optional().messages({
    'string.uri': 'GitHub URL must be a valid URL',
  }),
  website_url: stringOrNull().uri().optional().messages({
    'string.uri': 'Website URL must be a valid URL',
  }),
  years_experience: nullableNumberSchema.optional(),
  languages: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'Languages must be an array',
    'string.base': 'Each language must be a string',
  }),
  sort_order_skills: nullableNumberSchema.optional(),
  sort_order_education: nullableNumberSchema.optional(),
  sort_order_certifications: nullableNumberSchema.optional(),
  sort_order_work_experience: nullableNumberSchema.optional(),
  shift_start_time: timeStringOrNull().optional(),
  shift_end_time: timeStringOrNull().optional(),
  // instructor-related arrays (with optional id for updates)
  instructor_skills: Joi.array()
    .items(
      Joi.object({
        id: nullableNumberSchema.optional(),
        name: Joi.string().optional().messages({
          'string.base': 'Skill name must be a string',
        }),
        description: stringOrNull().optional(),
        level: stringOrNull().optional(),
        sort_order: nullableNumberSchema.optional(),
        is_active: Joi.boolean().optional().messages({
          'boolean.base': 'Active status must be true or false',
        }),
      }),
    )
    .optional(),
  instructor_educations: Joi.array()
    .items(
      Joi.object({
        id: nullableNumberSchema.optional(),
        school_name: Joi.string().optional().messages({
          'string.base': 'School name must be a string',
        }),
        degree: stringOrNull().optional(),
        field_of_study: stringOrNull().optional(),
        start_date: dateOrNull().optional(),
        end_date: dateOrNull().optional(),
        sort_order: nullableNumberSchema.optional(),
        is_active: Joi.boolean().optional().messages({
          'boolean.base': 'Active status must be true or false',
        }),
      }),
    )
    .optional(),
  instructor_certifications: Joi.array()
    .items(
      Joi.object({
        id: nullableNumberSchema.optional(),
        name: Joi.string().optional().messages({
          'string.base': 'Certification name must be a string',
        }),
        description: stringOrNull().optional(),
        url: stringOrNull().uri().optional().messages({
          'string.uri': 'Certification URL must be a valid URL',
        }),
        expiration_date: dateOrNull().optional(),
        issue_date: dateOrNull().optional(),
        sort_order: nullableNumberSchema.optional(),
        is_active: Joi.boolean().optional().messages({
          'boolean.base': 'Active status must be true or false',
        }),
      }),
    )
    .optional(),
  instructor_work_experiences: Joi.array()
    .items(
      Joi.object({
        id: nullableNumberSchema.optional(),
        company_name: Joi.string().optional().messages({
          'string.base': 'Company name must be a string',
        }),
        position: stringOrNull().optional(),
        start_date: dateOrNull().optional(),
        end_date: dateOrNull().optional(),
        description: Joi.array().items(Joi.string()).optional().messages({
          'array.base': 'Description must be an array',
          'string.base': 'Each description item must be a string',
        }),
        sort_order: nullableNumberSchema.optional(),
        is_active: Joi.boolean().optional().messages({
          'boolean.base': 'Active status must be true or false',
        }),
      }),
    )
    .optional(),
}).options({ abortEarly: false });

export const updateBookmarkBodySchema = Joi.object({
  bookmarks: Joi.array().items(Joi.string().min(1)).min(0).required().messages({
    'array.base': 'Bookmarks must be an array',
    'any.required': 'Bookmarks is required',
    'array.min': 'Bookmarks must be an array',
    'string.base': 'Each bookmark must be a string',
    'string.min': 'Each bookmark must not be empty',
  }),
}).options({ abortEarly: false });

export const resetPasswordBodySchema = Joi.object({
  password: passwordSchema.required(),
  password_confirm: Joi.string().valid(Joi.ref('password')).required().messages({
    'any.only': 'Password confirmation must match password',
    'any.required': 'Password confirmation is required',
    'string.empty': 'Password confirmation cannot be empty',
  }),
}).options({ abortEarly: false });
