import Joi from 'joi';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .messages({
    'number.base': 'Must be a number',
    'number.integer': 'Must be an integer',
    'number.positive': 'Must be positive',
  });

// App Schemas
export const getAllAppsQuerySchema = Joi.object({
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
  is_all: Joi.string().default('false').messages({
    'string.base': 'Is all must be a string',
  }),
  is_limited: Joi.string().default('false').messages({
    'string.base': 'Is limited must be a string',
  }),
  sort: Joi.string()
    .valid(
      'id:asc',
      'id:desc',
      'name:asc',
      'name:desc',
      'platform:asc',
      'platform:desc',
      'created_at:asc',
      'created_at:desc',
      'updated_at:asc',
      'updated_at:desc',
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of the valid sort options',
    }),
  platform: Joi.string().valid('ANDROID', 'WINDOWS').optional().messages({
    'string.base': 'Platform must be a string',
    'any.only': 'Platform must be either ANDROID or WINDOWS',
  }),
  is_active: Joi.string().optional().messages({
    'string.base': 'Is active must be a string',
  }),
});

export const appIdParamsSchema = Joi.object({
  id: numberSchema
    .required()
    .messages({
      'any.required': 'App ID is required',
      'number.base': 'App ID must be a number',
      'number.integer': 'App ID must be an integer',
      'number.positive': 'App ID must be positive',
    }),
});

// Version schema for use in app create/update
const appVersionSchema = Joi.object({
  id: numberSchema.optional().messages({
    'number.base': 'Version ID must be a number',
  }),
  version_name: Joi.string().min(1).max(50).required().messages({
    'string.base': 'Version name must be a string',
    'string.min': 'Version name must be at least 1 character long',
    'string.max': 'Version name must not exceed 50 characters',
    'any.required': 'Version name is required',
    'string.empty': 'Version name cannot be empty',
  }),
  version_code: numberSchema.required().messages({
    'any.required': 'Version code is required',
  }),
  build_number: numberSchema.optional().allow(null).messages({
    'number.base': 'Build number must be a number',
  }),
  min_sdk: numberSchema.optional().allow(null).messages({
    'number.base': 'Min SDK must be a number',
  }),
  target_sdk: numberSchema.optional().allow(null).messages({
    'number.base': 'Target SDK must be a number',
  }),
  file_url: Joi.string().required().messages({
    'string.base': 'File URL must be a string',
    'any.required': 'File URL is required',
  }),
  file_size_mb: Joi.number().positive().required().messages({
    'number.base': 'File size (MB) must be a number',
    'number.positive': 'File size (MB) must be positive',
    'any.required': 'File size (MB) is required',
  }),
  release_type: Joi.string()
    .valid('INTERNAL', 'BETA', 'STAGING', 'PRODUCTION')
    .required()
    .messages({
      'string.base': 'Release type must be a string',
      'any.only': 'Release type must be one of: INTERNAL, BETA, STAGING, PRODUCTION',
      'any.required': 'Release type is required',
    }),
  release_notes: Joi.string().optional().allow('', null).messages({
    'string.base': 'Release notes must be a string',
  }),
  is_force_update: Joi.boolean().default(false).messages({
    'boolean.base': 'Is force update must be a boolean',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Is active must be a boolean',
  }),
});

export const createAppBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character long',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
    'string.empty': 'Name cannot be empty',
  }),
  description: Joi.string().optional().allow('', null).messages({
    'string.base': 'Description must be a string',
  }),
  platform: Joi.string().valid('ANDROID', 'WINDOWS').required().messages({
    'string.base': 'Platform must be a string',
    'any.only': 'Platform must be either ANDROID or WINDOWS',
    'any.required': 'Platform is required',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  versions: Joi.array().items(appVersionSchema).optional().messages({
    'array.base': 'Versions must be an array',
  }),
}).options({ abortEarly: false });

export const updateAppBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character long',
    'string.max': 'Name must not exceed 255 characters',
  }),
  description: Joi.string().optional().allow('', null).messages({
    'string.base': 'Description must be a string',
  }),
  platform: Joi.string().valid('ANDROID', 'WINDOWS').optional().messages({
    'string.base': 'Platform must be a string',
    'any.only': 'Platform must be either ANDROID or WINDOWS',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  versions: Joi.array().items(appVersionSchema).optional().messages({
    'array.base': 'Versions must be an array',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided for update',
  })
  .options({ abortEarly: false });

// App Version Schemas
export const appIdAndVersionIdParamsSchema = Joi.object({
  appId: numberSchema
    .required()
    .messages({
      'any.required': 'App ID is required',
      'number.base': 'App ID must be a number',
      'number.integer': 'App ID must be an integer',
      'number.positive': 'App ID must be positive',
    }),
  versionId: numberSchema
    .required()
    .messages({
      'any.required': 'Version ID is required',
      'number.base': 'Version ID must be a number',
      'number.integer': 'Version ID must be an integer',
      'number.positive': 'Version ID must be positive',
    }),
});

export const appIdParamsSchemaForVersions = Joi.object({
  appId: numberSchema
    .required()
    .messages({
      'any.required': 'App ID is required',
      'number.base': 'App ID must be a number',
      'number.integer': 'App ID must be an integer',
      'number.positive': 'App ID must be positive',
    }),
});

export const getAllAppVersionsQuerySchema = Joi.object({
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
  is_all: Joi.string().default('false').messages({
    'string.base': 'Is all must be a string',
  }),
  sort: Joi.string()
    .valid(
      'version_code:asc',
      'version_code:desc',
      'version_name:asc',
      'version_name:desc',
      'uploaded_at:asc',
      'uploaded_at:desc',
    )
    .default('version_code:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of the valid sort options',
    }),
  release_type: Joi.string()
    .valid('INTERNAL', 'BETA', 'STAGING', 'PRODUCTION')
    .optional()
    .messages({
      'string.base': 'Release type must be a string',
      'any.only': 'Release type must be one of: INTERNAL, BETA, STAGING, PRODUCTION',
    }),
  is_active: Joi.string().optional().messages({
    'string.base': 'Is active must be a string',
  }),
  is_force_update: Joi.string().optional().messages({
    'string.base': 'Is force update must be a string',
  }),
});

export const createAppVersionBodySchema = Joi.object({
  version_name: Joi.string().min(1).max(50).required().messages({
    'string.base': 'Version name must be a string',
    'string.min': 'Version name must be at least 1 character long',
    'string.max': 'Version name must not exceed 50 characters',
    'any.required': 'Version name is required',
    'string.empty': 'Version name cannot be empty',
  }),
  version_code: numberSchema.required().messages({
    'any.required': 'Version code is required',
  }),
  build_number: numberSchema.optional().messages({
    'number.base': 'Build number must be a number',
  }),
  min_sdk: numberSchema.optional().messages({
    'number.base': 'Min SDK must be a number',
  }),
  target_sdk: numberSchema.optional().messages({
    'number.base': 'Target SDK must be a number',
  }),
  file_url: Joi.string().uri().required().messages({
    'string.base': 'File URL must be a string',
    'string.uri': 'File URL must be a valid URI',
    'any.required': 'File URL is required',
  }),
  file_size_mb: Joi.number().positive().required().messages({
    'number.base': 'File size (MB) must be a number',
    'number.positive': 'File size (MB) must be positive',
    'any.required': 'File size (MB) is required',
  }),
  checksum_sha256: Joi.string().length(64).required().messages({
    'string.base': 'Checksum (SHA256) must be a string',
    'string.length': 'Checksum (SHA256) must be 64 characters',
    'any.required': 'Checksum (SHA256) is required',
  }),
  release_type: Joi.string()
    .valid('INTERNAL', 'BETA', 'STAGING', 'PRODUCTION')
    .required()
    .messages({
      'string.base': 'Release type must be a string',
      'any.only': 'Release type must be one of: INTERNAL, BETA, STAGING, PRODUCTION',
      'any.required': 'Release type is required',
    }),
  release_notes: Joi.string().optional().allow('', null).messages({
    'string.base': 'Release notes must be a string',
  }),
  is_force_update: Joi.boolean().default(false).messages({
    'boolean.base': 'Is force update must be a boolean',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Is active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateAppVersionBodySchema = Joi.object({
  version_name: Joi.string().min(1).max(50).optional().messages({
    'string.base': 'Version name must be a string',
    'string.min': 'Version name must be at least 1 character long',
    'string.max': 'Version name must not exceed 50 characters',
  }),
  version_code: numberSchema.optional().messages({
    'number.base': 'Version code must be a number',
  }),
  build_number: numberSchema.optional().allow(null).messages({
    'number.base': 'Build number must be a number',
  }),
  min_sdk: numberSchema.optional().allow(null).messages({
    'number.base': 'Min SDK must be a number',
  }),
  target_sdk: numberSchema.optional().allow(null).messages({
    'number.base': 'Target SDK must be a number',
  }),
  file_url: Joi.string().uri().optional().messages({
    'string.base': 'File URL must be a string',
    'string.uri': 'File URL must be a valid URI',
  }),
  file_size_mb: Joi.number().positive().optional().messages({
    'number.base': 'File size (MB) must be a number',
    'number.positive': 'File size (MB) must be positive',
  }),
  checksum_sha256: Joi.string().length(64).optional().messages({
    'string.base': 'Checksum (SHA256) must be a string',
    'string.length': 'Checksum (SHA256) must be 64 characters',
  }),
  release_type: Joi.string()
    .valid('INTERNAL', 'BETA', 'STAGING', 'PRODUCTION')
    .optional()
    .messages({
      'string.base': 'Release type must be a string',
      'any.only': 'Release type must be one of: INTERNAL, BETA, STAGING, PRODUCTION',
    }),
  release_notes: Joi.string().optional().allow('', null).messages({
    'string.base': 'Release notes must be a string',
  }),
  is_force_update: Joi.boolean().optional().messages({
    'boolean.base': 'Is force update must be a boolean',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Is active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided for update',
  })
  .options({ abortEarly: false });

