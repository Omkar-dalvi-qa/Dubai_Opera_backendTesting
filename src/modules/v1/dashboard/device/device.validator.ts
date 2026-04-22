import Joi from 'joi';
import { DeviceCategory, DeviceConnectionType, DeviceType, Sdk } from '@prisma/client';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .messages({
    'number.base': 'Value must be a number',
    'number.integer': 'Value must be an integer',
    'number.positive': 'Value must be a positive number',
  });

const deviceCategorySchema = Joi.string()
  .valid(...Object.values(DeviceCategory))
  .messages({
    'string.base': 'Device category must be a string',
    'any.only': `Device category must be one of: ${Object.values(DeviceCategory).join(', ')}`,
  });

const deviceTypeSchema = Joi.string()
  .valid(...Object.values(DeviceType))
  .messages({
    'string.base': 'Device type must be a string',
    'any.only': 'Device type must be one of the valid device types',
  });

const connectionTypeSchema = Joi.string()
  .valid(...Object.values(DeviceConnectionType))
  .messages({
    'string.base': 'Connection type must be a string',
    'any.only': `Connection type must be one of: ${Object.values(DeviceConnectionType).join(', ')}`,
  });

const sdkSchema = Joi.string()
  .valid(...Object.values(Sdk))
  .messages({
    'string.base': 'SDK must be a string',
    'any.only': `SDK must be one of: ${Object.values(Sdk).join(', ')}`,
  });

export const getAllDevicesQuerySchema = Joi.object({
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
    'string.base': 'Show active only must be a string',
  }),
  is_limited: Joi.string().default('false').messages({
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
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of the valid sort options',
    }),
  organization_id: numberSchema.optional(),
  device_category: deviceCategorySchema.optional(),
  device_type: deviceTypeSchema.optional(),
  connection_type: connectionTypeSchema.optional(),
  is_active: Joi.string().optional().messages({
    'string.base': 'Active status must be a string',
  }),
  is_portable: Joi.string().optional().messages({
    'string.base': 'Portable flag must be a string',
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

export const deviceIdParamsSchema = Joi.object({
  id: numberSchema
    .required()
    .messages({
      'any.required': 'Device ID is required',
      'number.base': 'Device ID must be a number',
      'number.integer': 'Device ID must be an integer',
      'number.positive': 'Device ID must be a positive number',
    }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkDeviceQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Device IDs must be a comma-separated string',
    'any.required': 'At least one device ID is required',
  }),
});

export const createDeviceBodySchema = Joi.object({
  organization_id: numberSchema.optional().messages({
    'number.base': 'Organization ID must be a number',
  }),
  device_category: deviceCategorySchema.required().messages({
    'any.required': 'Device category is required',
  }),
  device_type: deviceTypeSchema.required().messages({
    'any.required': 'Device type is required',
  }),
  connection_type: connectionTypeSchema.required().messages({
    'any.required': 'Connection type is required',
  }),
  sdk: sdkSchema.optional().allow(null),
  manufacturer: Joi.string().min(1).max(255).required().messages({
    'string.base': 'Manufacturer must be a string',
    'string.min': 'Manufacturer must be at least 1 character long',
    'string.max': 'Manufacturer must not exceed 255 characters',
    'any.required': 'Manufacturer is required',
    'string.empty': 'Manufacturer cannot be empty',
  }),
  model: Joi.string().min(1).max(255).required().messages({
    'string.base': 'Model must be a string',
    'string.min': 'Model must be at least 1 character long',
    'string.max': 'Model must not exceed 255 characters',
    'any.required': 'Model is required',
    'string.empty': 'Model cannot be empty',
  }),
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'Device name must be a string',
    'string.min': 'Device name must be at least 1 character long',
    'string.max': 'Device name must not exceed 255 characters',
    'any.required': 'Device name is required',
    'string.empty': 'Device name cannot be empty',
  }),
  description: Joi.string().optional().allow('', null).messages({
    'string.base': 'Description must be a string',
  }),
  is_portable: Joi.boolean().default(false).messages({
    'boolean.base': 'Portable flag must be true or false',
  }),
  specifications: Joi.object().optional().allow(null).messages({
    'object.base': 'Specifications must be an object',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateDeviceBodySchema = Joi.object({
  device_category: deviceCategorySchema.optional(),
  device_type: deviceTypeSchema.optional(),
  connection_type: connectionTypeSchema.optional(),
  sdk: sdkSchema.optional().allow(null),
  manufacturer: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Manufacturer must be a string',
    'string.min': 'Manufacturer must be at least 1 character long',
    'string.max': 'Manufacturer must not exceed 255 characters',
  }),
  model: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Model must be a string',
    'string.min': 'Model must be at least 1 character long',
    'string.max': 'Model must not exceed 255 characters',
  }),
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Device name must be a string',
    'string.min': 'Device name must be at least 1 character long',
    'string.max': 'Device name must not exceed 255 characters',
  }),
  description: Joi.string().optional().allow('', null).messages({
    'string.base': 'Description must be a string',
  }),
  is_portable: Joi.boolean().optional().messages({
    'boolean.base': 'Portable flag must be true or false',
  }),
  specifications: Joi.object().optional().allow(null).messages({
    'object.base': 'Specifications must be an object',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the device',
  })
  .options({ abortEarly: false });

