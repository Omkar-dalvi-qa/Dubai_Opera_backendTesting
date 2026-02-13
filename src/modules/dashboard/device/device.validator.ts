import Joi from 'joi';
import { DeviceCategory, DeviceConnectionType, DeviceType, Sdk } from '@prisma/client';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .messages({
    'number.base': 'must be a number',
    'number.integer': 'must be an integer',
    'number.positive': 'must be positive',
  });

const deviceCategorySchema = Joi.string()
  .valid(...Object.values(DeviceCategory))
  .messages({
    'string.base': 'device_category must be a string',
    'any.only': `device_category must be one of: ${Object.values(DeviceCategory).join(', ')}`,
  });

const deviceTypeSchema = Joi.string()
  .valid(...Object.values(DeviceType))
  .messages({
    'string.base': 'device_type must be a string',
    'any.only': `device_type must be one of the valid device types`,
  });

const connectionTypeSchema = Joi.string()
  .valid(...Object.values(DeviceConnectionType))
  .messages({
    'string.base': 'connection_type must be a string',
    'any.only': `connection_type must be one of: ${Object.values(DeviceConnectionType).join(', ')}`,
  });

const sdkSchema = Joi.string()
  .valid(...Object.values(Sdk))
  .messages({
    'string.base': 'sdk must be a string',
    'any.only': `sdk must be one of: ${Object.values(Sdk).join(', ')}`,
  });

export const getAllDevicesQuerySchema = Joi.object({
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
      'created_at:asc',
      'created_at:desc',
      'updated_at:asc',
      'updated_at:desc',
      'name:asc',
      'name:desc',
      'manufacturer:asc',
      'manufacturer:desc',
      'model:asc',
      'model:desc',
      'device_category:asc',
      'device_category:desc',
      'device_type:asc',
      'device_type:desc',
      'is_active:asc',
      'is_active:desc',
      'is_portable:asc',
      'is_portable:desc',
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'sort must be a string',
      'any.only': 'sort must be one of the valid sort options',
    }),
  organization_id: numberSchema.optional(),
  device_category: deviceCategorySchema.optional(),
  device_type: deviceTypeSchema.optional(),
  connection_type: connectionTypeSchema.optional(),
  is_active: Joi.string().optional().messages({
    'string.base': 'is_active must be a string',
  }),
  is_portable: Joi.string().optional().messages({
    'string.base': 'is_portable must be a string',
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

export const deviceIdParamsSchema = Joi.object({
  id: numberSchema
    .required()
    .messages({
      'any.required': 'device id is required',
      'number.base': 'device id must be a number',
      'number.integer': 'device id must be an integer',
      'number.positive': 'device id must be positive',
    }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkDeviceQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

export const createDeviceBodySchema = Joi.object({
  organization_id: numberSchema.optional().messages({
    'number.base': 'organization_id must be a number',
  }),
  device_category: deviceCategorySchema.required().messages({
    'any.required': 'device_category is required',
  }),
  device_type: deviceTypeSchema.required().messages({
    'any.required': 'device_type is required',
  }),
  connection_type: connectionTypeSchema.required().messages({
    'any.required': 'connection_type is required',
  }),
  sdk: sdkSchema.optional().allow(null),
  manufacturer: Joi.string().min(1).max(255).required().messages({
    'string.base': 'manufacturer must be a string',
    'string.min': 'manufacturer must be at least 1 character long',
    'string.max': 'manufacturer must not exceed 255 characters',
    'any.required': 'manufacturer is required',
    'string.empty': 'manufacturer cannot be empty',
  }),
  model: Joi.string().min(1).max(255).required().messages({
    'string.base': 'model must be a string',
    'string.min': 'model must be at least 1 character long',
    'string.max': 'model must not exceed 255 characters',
    'any.required': 'model is required',
    'string.empty': 'model cannot be empty',
  }),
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
  is_portable: Joi.boolean().default(false).messages({
    'boolean.base': 'is_portable must be a boolean',
  }),
  specifications: Joi.object().optional().allow(null).messages({
    'object.base': 'specifications must be an object',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateDeviceBodySchema = Joi.object({
  device_category: deviceCategorySchema.optional(),
  device_type: deviceTypeSchema.optional(),
  connection_type: connectionTypeSchema.optional(),
  sdk: sdkSchema.optional().allow(null),
  manufacturer: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'manufacturer must be a string',
    'string.min': 'manufacturer must be at least 1 character long',
    'string.max': 'manufacturer must not exceed 255 characters',
  }),
  model: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'model must be a string',
    'string.min': 'model must be at least 1 character long',
    'string.max': 'model must not exceed 255 characters',
  }),
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
  }),
  description: Joi.string().optional().allow('', null).messages({
    'string.base': 'description must be a string',
  }),
  is_portable: Joi.boolean().optional().messages({
    'boolean.base': 'is_portable must be a boolean',
  }),
  specifications: Joi.object().optional().allow(null).messages({
    'object.base': 'specifications must be an object',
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

