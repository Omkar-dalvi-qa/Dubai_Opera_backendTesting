import Joi from 'joi';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .messages({
    'number.base': 'must be a number',
    'number.integer': 'must be an integer',
    'number.positive': 'must be positive',
  });

export const getAllTerminalsQuerySchema = Joi.object({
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
      'string.base': 'sort must be a string',
      'any.only': 'sort must be one of the valid sort options',
    }),
  business_unit_id: numberSchema.optional(),
  location_id: numberSchema.optional().allow(null),
  sub_location_id: numberSchema.optional().allow(null),
  terminal_type: Joi.string().valid('POS', 'KIOSK').optional().messages({
    'string.base': 'terminal_type must be a string',
    'any.only': 'terminal_type must be one of: POS, KIOSK',
  }),
  is_active: Joi.string().optional().messages({
    'string.base': 'is_active must be a string',
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

export const terminalIdParamsSchema = Joi.object({
  id: numberSchema
    .required()
    .messages({
      'any.required': 'terminal id is required',
      'number.base': 'terminal id must be a number',
      'number.integer': 'terminal id must be an integer',
      'number.positive': 'terminal id must be positive',
    }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkTerminalQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

// export const createTerminalBodySchema = Joi.object({
//   business_unit_id: numberSchema.optional(),
//   location_id: numberSchema.optional().allow(null),
//   sub_location_id: numberSchema.optional().allow(null),
//   user_id: numberSchema.optional(),
//   name: Joi.string().min(1).max(255).required().messages({
//     'string.base': 'name must be a string',
//     'string.min': 'name must be at least 1 character long',
//     'string.max': 'name must not exceed 255 characters',
//     'any.required': 'name is required',
//     'string.empty': 'name cannot be empty',
//   }),
//   code: Joi.string().min(1).max(100).optional().allow('', null).messages({
//     'string.base': 'code must be a string',
//     'string.min': 'code must be at least 1 character long',
//     'string.max': 'code must not exceed 100 characters',
//   }),
//   terminal_type: Joi.string().valid('POS', 'KIOSK').required().messages({
//     'string.base': 'terminal_type must be a string',
//     'any.only': 'terminal_type must be one of: POS, KIOSK',
//     'any.required': 'terminal_type is required',
//   }),
//   ip_address: Joi.string().ip().optional().allow('', null).messages({
//     'string.base': 'ip_address must be a string',
//     'string.ip': 'ip_address must be a valid IP address',
//   }),
//   mac_address: Joi.string().optional().allow('', null).messages({
//     'string.base': 'mac_address must be a string',
//   }),
//   is_active: Joi.boolean().default(true).messages({
//     'boolean.base': 'is_active must be a boolean',
//   }),
// }).options({ abortEarly: false });

export const updateTerminalBodySchema = Joi.object({
  business_unit_id: numberSchema.optional(),
  location_id: numberSchema.optional().allow(null),
  sub_location_id: numberSchema.optional().allow(null),
  user_id: numberSchema.optional(),
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
  }),
  code: Joi.string().min(1).max(100).optional().allow('', null).messages({
    'string.base': 'code must be a string',
    'string.min': 'code must be at least 1 character long',
    'string.max': 'code must not exceed 100 characters',
  }),
  terminal_type: Joi.string().valid('POS', 'KIOSK').optional().messages({
    'string.base': 'terminal_type must be a string',
    'any.only': 'terminal_type must be one of: POS, KIOSK',
  }),
  ip_address: Joi.string().ip().optional().allow('', null).messages({
    'string.base': 'ip_address must be a string',
    'string.ip': 'ip_address must be a valid IP address',
  }),
  mac_address: Joi.string().optional().allow('', null).messages({
    'string.base': 'mac_address must be a string',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  status: Joi.string().valid('PENDING', 'APPROVED', 'REJECTED').optional().messages({
    'string.base': 'status must be a string',
    'any.only': 'status must be one of: PENDING, APPROVED, REJECTED',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

// Terminal Device Validators
export const getAllTerminalDevicesQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().allow('').default(''),
  is_all: Joi.string().default('false'),
  sort: Joi.string()
    .valid(
      'created_at:asc',
      'created_at:desc',
      'device_code:asc',
      'device_code:desc',
      'status:asc',
      'status:desc',
    )
    .default('created_at:desc'),
  terminal_id: numberSchema.optional(),
  device_id: numberSchema.optional(),
  status: Joi.string()
    .valid('ACTIVE', 'INACTIVE', 'MAINTENANCE', 'FAULTY', 'RETIRED')
    .optional(),
});

export const terminalDeviceIdParamsSchema = Joi.object({
  id: numberSchema.required(),
});

export const createTerminalDeviceBodySchema = Joi.object({
  terminal_id: numberSchema.required(),
  device_id: numberSchema.required(),
  device_code: Joi.string().min(1).max(100).required().messages({
    'any.required': 'device_code is required',
  }),
  serial_number: Joi.string().optional().allow('', null),
  ip_address: Joi.string().ip().optional().allow('', null),
  mac_address: Joi.string().optional().allow('', null),
  firmware_version: Joi.string().optional().allow('', null),
  driver_version: Joi.string().optional().allow('', null),
  status: Joi.string()
    .valid('ACTIVE', 'INACTIVE', 'MAINTENANCE', 'FAULTY', 'RETIRED')
    .default('ACTIVE'),
  installation_date: Joi.date().optional().allow(null),
  purchase_date: Joi.date().optional().allow(null),
  warranty_expiry: Joi.date().optional().allow(null),
}).options({ abortEarly: false });

export const updateTerminalDeviceBodySchema = Joi.object({
  device_id: numberSchema.optional(),
  device_code: Joi.string().min(1).max(100).optional(),
  serial_number: Joi.string().optional().allow('', null),
  ip_address: Joi.string().ip().optional().allow('', null),
  mac_address: Joi.string().optional().allow('', null),
  firmware_version: Joi.string().optional().allow('', null),
  driver_version: Joi.string().optional().allow('', null),
  status: Joi.string()
    .valid('ACTIVE', 'INACTIVE', 'MAINTENANCE', 'FAULTY', 'RETIRED')
    .optional(),
  installation_date: Joi.date().optional().allow(null),
  purchase_date: Joi.date().optional().allow(null),
  warranty_expiry: Joi.date().optional().allow(null),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

// Terminal Command Validators
export const getAllTerminalCommandsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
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
  terminal_id: numberSchema.required(),
  command_type: Joi.string()
    .valid(
      'SHOW_LABEL',
      'SHOW_DEBUG_INFO',
      'REBOOT',
      'SHUTDOWN',
      'UPDATE_FIRMWARE',
      'UPDATE_DRIVER',
      'CLEAR_CACHE',
      'GET_STATUS',
      'GET_DEVICE_INFO',
      'GET_DEVICE_LOG',
    )
    .optional(),
  status: Joi.string()
    .valid('PENDING', 'SUCCESS', 'FAILED', 'TIMEOUT', 'CANCELLED')
    .optional(),
});

export const terminalCommandIdParamsSchema = Joi.object({
  id: numberSchema.required(),
});

export const createTerminalCommandBodySchema = Joi.object({
  terminal_id: numberSchema.required(),
  command_type: Joi.string()
    .valid(
      'SHOW_LABEL',
      'SHOW_DEBUG_INFO',
      'REBOOT',
      'SHUTDOWN',
      'UPDATE_FIRMWARE',
      'UPDATE_DRIVER',
      'CLEAR_CACHE',
      'GET_STATUS',
      'GET_DEVICE_INFO',
      'GET_DEVICE_LOG',
    )
    .required(),
  command_payload: Joi.object().optional().allow(null),
  status: Joi.string()
    .valid('PENDING', 'SUCCESS', 'FAILED', 'TIMEOUT', 'CANCELLED')
    .default('PENDING'),
}).options({ abortEarly: false });

export const updateTerminalCommandBodySchema = Joi.object({
  command_type: Joi.string()
    .valid(
      'SHOW_LABEL',
      'SHOW_DEBUG_INFO',
      'REBOOT',
      'SHUTDOWN',
      'UPDATE_FIRMWARE',
      'UPDATE_DRIVER',
      'CLEAR_CACHE',
      'GET_STATUS',
      'GET_DEVICE_INFO',
      'GET_DEVICE_LOG',
    )
    .optional(),
  command_payload: Joi.object().optional().allow(null),
  status: Joi.string()
    .valid('PENDING', 'SUCCESS', 'FAILED', 'TIMEOUT', 'CANCELLED')
    .optional(),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

