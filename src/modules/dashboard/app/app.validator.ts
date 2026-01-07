import Joi from 'joi';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .messages({
    'number.base': 'must be a number',
    'number.integer': 'must be an integer',
    'number.positive': 'must be positive',
  });

// App Schemas
export const getAllAppsQuerySchema = Joi.object({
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
  is_all: Joi.string().default('false').messages({
    'string.base': 'is_all must be a string',
  }),
  is_limited: Joi.string().default('false').messages({
    'string.base': 'is_limited must be a string',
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
      'string.base': 'sort must be a string',
      'any.only': 'sort must be one of the valid sort options',
    }),
  platform: Joi.string().valid('ANDROID', 'WINDOWS').optional().messages({
    'string.base': 'platform must be a string',
    'any.only': 'platform must be either ANDROID or WINDOWS',
  }),
  is_active: Joi.string().optional().messages({
    'string.base': 'is_active must be a string',
  }),
});

export const appIdParamsSchema = Joi.object({
  id: numberSchema
    .required()
    .messages({
      'any.required': 'app id is required',
      'number.base': 'app id must be a number',
      'number.integer': 'app id must be an integer',
      'number.positive': 'app id must be positive',
    }),
});

// Version schema for use in app create/update
const appVersionSchema = Joi.object({
  id: numberSchema.optional().messages({
    'number.base': 'version id must be a number',
  }),
  version_name: Joi.string().min(1).max(50).required().messages({
    'string.base': 'version_name must be a string',
    'string.min': 'version_name must be at least 1 character long',
    'string.max': 'version_name must not exceed 50 characters',
    'any.required': 'version_name is required',
    'string.empty': 'version_name cannot be empty',
  }),
  version_code: numberSchema.required().messages({
    'any.required': 'version_code is required',
  }),
  build_number: numberSchema.optional().allow(null).messages({
    'number.base': 'build_number must be a number',
  }),
  min_sdk: numberSchema.optional().allow(null).messages({
    'number.base': 'min_sdk must be a number',
  }),
  target_sdk: numberSchema.optional().allow(null).messages({
    'number.base': 'target_sdk must be a number',
  }),
  file_url: Joi.string().required().messages({
    'string.base': 'file_url must be a string',
    'any.required': 'file_url is required',
  }),
  file_size_mb: Joi.number().positive().required().messages({
    'number.base': 'file_size_mb must be a number',
    'number.positive': 'file_size_mb must be positive',
    'any.required': 'file_size_mb is required',
  }),
  release_type: Joi.string()
    .valid('INTERNAL', 'BETA', 'STAGING', 'PRODUCTION')
    .required()
    .messages({
      'string.base': 'release_type must be a string',
      'any.only': 'release_type must be one of: INTERNAL, BETA, STAGING, PRODUCTION',
      'any.required': 'release_type is required',
    }),
  release_notes: Joi.string().optional().allow('', null).messages({
    'string.base': 'release_notes must be a string',
  }),
  is_force_update: Joi.boolean().default(false).messages({
    'boolean.base': 'is_force_update must be a boolean',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
});

export const createAppBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  description: Joi.string().optional().allow('', null).messages({
    'string.base': 'description must be a string',
  }),
  platform: Joi.string().valid('ANDROID', 'WINDOWS').required().messages({
    'string.base': 'platform must be a string',
    'any.only': 'platform must be either ANDROID or WINDOWS',
    'any.required': 'platform is required',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  versions: Joi.array().items(appVersionSchema).optional().messages({
    'array.base': 'versions must be an array',
  }),
}).options({ abortEarly: false });

export const updateAppBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
  }),
  description: Joi.string().optional().allow('', null).messages({
    'string.base': 'description must be a string',
  }),
  platform: Joi.string().valid('ANDROID', 'WINDOWS').optional().messages({
    'string.base': 'platform must be a string',
    'any.only': 'platform must be either ANDROID or WINDOWS',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  versions: Joi.array().items(appVersionSchema).optional().messages({
    'array.base': 'versions must be an array',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

// App Version Schemas
export const appIdAndVersionIdParamsSchema = Joi.object({
  appId: numberSchema
    .required()
    .messages({
      'any.required': 'app id is required',
      'number.base': 'app id must be a number',
      'number.integer': 'app id must be an integer',
      'number.positive': 'app id must be positive',
    }),
  versionId: numberSchema
    .required()
    .messages({
      'any.required': 'version id is required',
      'number.base': 'version id must be a number',
      'number.integer': 'version id must be an integer',
      'number.positive': 'version id must be positive',
    }),
});

export const appIdParamsSchemaForVersions = Joi.object({
  appId: numberSchema
    .required()
    .messages({
      'any.required': 'app id is required',
      'number.base': 'app id must be a number',
      'number.integer': 'app id must be an integer',
      'number.positive': 'app id must be positive',
    }),
});

export const getAllAppVersionsQuerySchema = Joi.object({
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
  is_all: Joi.string().default('false').messages({
    'string.base': 'is_all must be a string',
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
      'string.base': 'sort must be a string',
      'any.only': 'sort must be one of the valid sort options',
    }),
  release_type: Joi.string()
    .valid('INTERNAL', 'BETA', 'STAGING', 'PRODUCTION')
    .optional()
    .messages({
      'string.base': 'release_type must be a string',
      'any.only': 'release_type must be one of: INTERNAL, BETA, STAGING, PRODUCTION',
    }),
  is_active: Joi.string().optional().messages({
    'string.base': 'is_active must be a string',
  }),
  is_force_update: Joi.string().optional().messages({
    'string.base': 'is_force_update must be a string',
  }),
});

export const createAppVersionBodySchema = Joi.object({
  version_name: Joi.string().min(1).max(50).required().messages({
    'string.base': 'version_name must be a string',
    'string.min': 'version_name must be at least 1 character long',
    'string.max': 'version_name must not exceed 50 characters',
    'any.required': 'version_name is required',
    'string.empty': 'version_name cannot be empty',
  }),
  version_code: numberSchema.required().messages({
    'any.required': 'version_code is required',
  }),
  build_number: numberSchema.optional().messages({
    'number.base': 'build_number must be a number',
  }),
  min_sdk: numberSchema.optional().messages({
    'number.base': 'min_sdk must be a number',
  }),
  target_sdk: numberSchema.optional().messages({
    'number.base': 'target_sdk must be a number',
  }),
  file_url: Joi.string().uri().required().messages({
    'string.base': 'file_url must be a string',
    'string.uri': 'file_url must be a valid URI',
    'any.required': 'file_url is required',
  }),
  file_size_mb: Joi.number().positive().required().messages({
    'number.base': 'file_size_mb must be a number',
    'number.positive': 'file_size_mb must be positive',
    'any.required': 'file_size_mb is required',
  }),
  checksum_sha256: Joi.string().length(64).required().messages({
    'string.base': 'checksum_sha256 must be a string',
    'string.length': 'checksum_sha256 must be 64 characters (SHA256 hash)',
    'any.required': 'checksum_sha256 is required',
  }),
  release_type: Joi.string()
    .valid('INTERNAL', 'BETA', 'STAGING', 'PRODUCTION')
    .required()
    .messages({
      'string.base': 'release_type must be a string',
      'any.only': 'release_type must be one of: INTERNAL, BETA, STAGING, PRODUCTION',
      'any.required': 'release_type is required',
    }),
  release_notes: Joi.string().optional().allow('', null).messages({
    'string.base': 'release_notes must be a string',
  }),
  is_force_update: Joi.boolean().default(false).messages({
    'boolean.base': 'is_force_update must be a boolean',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateAppVersionBodySchema = Joi.object({
  version_name: Joi.string().min(1).max(50).optional().messages({
    'string.base': 'version_name must be a string',
    'string.min': 'version_name must be at least 1 character long',
    'string.max': 'version_name must not exceed 50 characters',
  }),
  version_code: numberSchema.optional().messages({
    'number.base': 'version_code must be a number',
  }),
  build_number: numberSchema.optional().allow(null).messages({
    'number.base': 'build_number must be a number',
  }),
  min_sdk: numberSchema.optional().allow(null).messages({
    'number.base': 'min_sdk must be a number',
  }),
  target_sdk: numberSchema.optional().allow(null).messages({
    'number.base': 'target_sdk must be a number',
  }),
  file_url: Joi.string().uri().optional().messages({
    'string.base': 'file_url must be a string',
    'string.uri': 'file_url must be a valid URI',
  }),
  file_size_mb: Joi.number().positive().optional().messages({
    'number.base': 'file_size_mb must be a number',
    'number.positive': 'file_size_mb must be positive',
  }),
  checksum_sha256: Joi.string().length(64).optional().messages({
    'string.base': 'checksum_sha256 must be a string',
    'string.length': 'checksum_sha256 must be 64 characters (SHA256 hash)',
  }),
  release_type: Joi.string()
    .valid('INTERNAL', 'BETA', 'STAGING', 'PRODUCTION')
    .optional()
    .messages({
      'string.base': 'release_type must be a string',
      'any.only': 'release_type must be one of: INTERNAL, BETA, STAGING, PRODUCTION',
    }),
  release_notes: Joi.string().optional().allow('', null).messages({
    'string.base': 'release_notes must be a string',
  }),
  is_force_update: Joi.boolean().optional().messages({
    'boolean.base': 'is_force_update must be a boolean',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

