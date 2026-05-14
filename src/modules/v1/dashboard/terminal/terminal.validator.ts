import Joi from 'joi';
import { CommandType, CommandStatus } from '@prisma/client';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .messages({
    'number.base': 'Must be a number',
    'number.integer': 'Must be an integer',
    'number.positive': 'Must be a positive number',
  });

export const getAllTerminalsQuerySchema = Joi.object({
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
      'code:asc',
      'code:desc',
      'terminal_type:asc',
      'terminal_type:desc',
      'is_active:asc',
      'is_active:desc',
      'status:asc',
      'status:desc',
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of the valid sort options',
    }),
  business_unit_id: numberSchema.optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  location_id: numberSchema.optional().allow(null).messages({
    'number.base': 'Location ID must be a number',
  }),
  sub_location_id: numberSchema.optional().allow(null).messages({
    'number.base': 'Sub location ID must be a number',
  }),
  terminal_type: Joi.string().valid('POS', 'KIOSK').optional().messages({
    'string.base': 'Terminal type must be a string',
    'any.only': 'Terminal type must be one of: POS, KIOSK',
  }),
  is_active: Joi.string().optional().messages({
    'string.base': 'Active status must be a string',
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

export const terminalIdParamsSchema = Joi.object({
  id: numberSchema
    .required()
    .messages({
      'any.required': 'Terminal ID is required',
      'number.base': 'Terminal ID must be a number',
      'number.integer': 'Terminal ID must be an integer',
      'number.positive': 'Terminal ID must be a positive number',
    }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkTerminalQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Terminal IDs must be a comma-separated string',
    'any.required': 'At least one terminal ID is required',
  }),
});

const terminalDeviceSchema = Joi.object({
  id: numberSchema.optional(),
  device_id: numberSchema.required().messages({
    'any.required': 'Device ID is required',
  }),
  device_code: Joi.string().required().messages({
    'any.required': 'Device code is required',
  }),
  serial_number: Joi.string().optional().allow(null, ''),
  ip_address: Joi.string().ip().optional().allow(null, ''),
  mac_address: Joi.string().optional().allow(null, ''),
  firmware_version: Joi.string().optional().allow(null, ''),
  driver_version: Joi.string().optional().allow(null, ''),
  status: Joi.string().valid('ACTIVE', 'INACTIVE', 'MAINTENANCE', 'FAULTY', 'RETIRED').optional(),
  installation_date: Joi.date().iso().optional().allow(null),
  purchase_date: Joi.date().iso().optional().allow(null),
  warranty_expiry: Joi.date().iso().optional().allow(null),
  sdk: Joi.string().valid('EPSON_TM', 'STAR').optional().allow(null),
});

export const updateTerminalBodySchema = Joi.object({
  business_unit_id: numberSchema.optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  location_id: numberSchema.optional().allow(null).messages({
    'number.base': 'Location ID must be a number',
  }),
  sub_location_id: numberSchema.optional().allow(null).messages({
    'number.base': 'Sub location ID must be a number',
  }),
  user_id: numberSchema.optional().messages({
    'number.base': 'User ID must be a number',
  }),
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character',
    'string.max': 'Name must not exceed 255 characters',
  }),
  code: Joi.string().min(1).max(100).optional().allow('', null).messages({
    'string.base': 'Code must be a string',
    'string.min': 'Code must be at least 1 character',
    'string.max': 'Code must not exceed 100 characters',
  }),
  terminal_type: Joi.string().valid('POS', 'KIOSK').optional().messages({
    'string.base': 'Terminal type must be a string',
    'any.only': 'Terminal type must be one of: POS, KIOSK',
  }),
  device_os: Joi.string()
    .valid('android', 'windows', 'ios', 'linux', 'macos', 'web')
    .empty('')
    .required()
    .messages({
      'string.base': 'Device OS must be a string',
      'any.required': 'Device OS is required',
      'any.only': 'Device OS must be one of: android, windows, ios, linux, macos, web',
    }),
  ip_address: Joi.string().ip().optional().allow('', null).messages({
    'string.base': 'IP address must be a string',
    'string.ip': 'IP address must be a valid IP address',
  }),
  mac_address: Joi.string().optional().allow('', null).messages({
    'string.base': 'MAC address must be a string',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  status: Joi.string().valid('PENDING', 'APPROVED', 'REJECTED').optional().messages({
    'string.base': 'Status must be a string',
    'any.only': 'Status must be one of: PENDING, APPROVED, REJECTED',
  }),
  product_types: Joi.array()
    .items(
      Joi.string().valid('SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION', 'EVENT', 'CASH_CARD'),
    )
    .optional()
    .messages({
      'array.base': 'Product types must be an array',
    }),
  terminal_devices: Joi.array().items(terminalDeviceSchema).optional(),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the terminal',
  })
  .options({ abortEarly: false });

// Terminal Command Validators
export const getAllTerminalCommandsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'Page must be a number',
    'number.min': 'Page must be at least 1',
  }),
  limit: Joi.number().integer().min(1).max(100).default(10).messages({
    'number.base': 'Limit must be a number',
    'number.min': 'Limit must be at least 1',
    'number.max': 'Limit must not exceed 100',
  }),
  is_all: Joi.string().default('false'),
  sort: Joi.string()
    .valid(
      'created_at:asc',
      'created_at:desc',
      'logged_at:asc',
      'logged_at:desc',
      'status:asc',
      'status:desc',
    )
    .default('created_at:desc'),
  terminal_id: numberSchema.required().messages({
    'any.required': 'Terminal ID is required',
  }),
  command_type: Joi.string()
    .valid(...Object.values(CommandType))
    .optional(),
  status: Joi.string()
    .valid(...Object.values(CommandStatus))
    .optional(),
});

export const terminalCommandIdParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'any.required': 'Terminal command ID is required',
  }),
});

export const createTerminalCommandBodySchema = Joi.object({
  terminal_id: numberSchema.required().messages({
    'any.required': 'Terminal ID is required',
  }),
  command_type: Joi.string()
    .valid(...Object.values(CommandType))
    .required()
    .messages({
      'any.required': 'Command type is required',
    }),
  command_payload: Joi.object().optional().allow(null),
  status: Joi.string()
    .valid(...Object.values(CommandStatus))
    .default('PENDING'),
}).options({ abortEarly: false });

export const updateTerminalCommandBodySchema = Joi.object({
  command_type: Joi.string()
    .valid(...Object.values(CommandType))
    .optional(),
  command_payload: Joi.object().optional().allow(null),
  status: Joi.string()
    .valid(...Object.values(CommandStatus))
    .optional(),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the terminal command',
  })
  .options({ abortEarly: false });
