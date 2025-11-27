import Joi from 'joi';

const uuidSchema = Joi.string()
    .uuid({ version: 'uuidv4' })
    .messages({
        'string.guid': 'must be a valid UUID',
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
    is_all: Joi.string().default(false).messages({
        'string.base': 'is_all must be a string',
    }),
    is_limited: Joi.string().default(false).messages({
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
            'status:asc',
            'status:desc',
            'is_active:asc',
            'is_active:desc'
        )
        .default('created_at:desc')
        .messages({
            'string.base': 'sortBy must be a string',
            'any.only': 'sortBy must be one of: created_at, updated_at, name, code, status, is_active',
        }),
    sub_location_id: Joi.string().uuid().optional(),
    status: Joi.string().optional(),
    is_active: Joi.string().optional(),
    created_at_min: Joi.date().optional(),
    created_at_max: Joi.date().optional(),
});

export const terminalIdParamsSchema = Joi.object({
    id: Joi.alternatives()
        .try(uuidSchema, Joi.string().valid('new'))
        .required()
        .messages({
            'any.required': 'terminal id is required',
            'string.empty': 'terminal id cannot be empty',
            'alternatives.match': 'terminal id must be a valid UUID or "new"',
        }),
});

export const createTerminalBodySchema = Joi.object({
    sub_location_id: Joi.string().uuid().required().messages({
        'string.base': 'sub_location_id must be a string',
        'string.guid': 'sub_location_id must be a valid UUID',
        'any.required': 'sub_location_id is required',
    }),
    name: Joi.string().min(2).max(255).required().messages({
        'string.base': 'name must be a string',
        'string.min': 'name must be at least 2 characters long',
        'string.max': 'name must not exceed 255 characters',
        'any.required': 'name is required',
        'string.empty': 'name cannot be empty',
    }),
    code: Joi.string().min(1).max(50).optional().allow('').messages({
        'string.base': 'code must be a string',
        'string.min': 'code must be at least 1 character long',
        'string.max': 'code must not exceed 50 characters',
    }),
    terminal_type: Joi.string().optional().allow('').messages({
        'string.base': 'terminal_type must be a string',
    }),
    ip_address: Joi.string().ip().optional().allow('').messages({
        'string.base': 'ip_address must be a string',
        'string.ip': 'ip_address must be a valid IP address',
    }),
    mac_address: Joi.string().optional().allow('').messages({
        'string.base': 'mac_address must be a string',
    }),
    serial_number: Joi.string().optional().allow('').messages({
        'string.base': 'serial_number must be a string',
    }),
    status: Joi.string().valid('ACTIVE', 'INACTIVE', 'MAINTENANCE', 'ASSIGNED', 'UNASSIGNED').default('UNASSIGNED').messages({
        'string.base': 'status must be a string',
        'any.only': 'status must be one of: ACTIVE, INACTIVE, MAINTENANCE, ASSIGNED, UNASSIGNED',
    }),
    api_key: Joi.string().optional().allow('').messages({
        'string.base': 'api_key must be a string',
    }),
    configuration: Joi.object().optional().messages({
        'object.base': 'configuration must be an object',
    }),
    is_active: Joi.boolean().default(true).messages({
        'boolean.base': 'is_active must be a boolean',
    }),
    devices: Joi.array()
        .items(
            Joi.object({
                device_id: uuidSchema.required().messages({
                    'any.required': 'device_id is required',
                }),
                device_type_id: uuidSchema.required().messages({
                    'any.required': 'device_type_id is required',
                }),
                is_primary: Joi.boolean().default(false).messages({
                    'boolean.base': 'is_primary must be a boolean',
                }),
                sort_order: Joi.number().integer().min(0).default(0).messages({
                    'number.base': 'sort_order must be a number',
                    'number.integer': 'sort_order must be an integer',
                    'number.min': 'sort_order must be at least 0',
                }),
                is_active: Joi.boolean().default(true).messages({
                    'boolean.base': 'is_active must be a boolean',
                }),
            })
        )
        .optional()
        .messages({
            'array.base': 'devices must be an array',
        }),
}).options({ abortEarly: false });

export const updateTerminalBodySchema = Joi.object({
    sub_location_id: Joi.string().uuid().optional().messages({
        'string.base': 'sub_location_id must be a string',
        'string.guid': 'sub_location_id must be a valid UUID',
    }),
    name: Joi.string().min(2).max(255).optional().messages({
        'string.base': 'name must be a string',
        'string.min': 'name must be at least 2 characters long',
        'string.max': 'name must not exceed 255 characters',
    }),
    code: Joi.string().min(1).max(50).optional().allow('').messages({
        'string.base': 'code must be a string',
        'string.min': 'code must be at least 1 character long',
        'string.max': 'code must not exceed 50 characters',
    }),
    terminal_type: Joi.string().optional().allow('').messages({
        'string.base': 'terminal_type must be a string',
    }),
    ip_address: Joi.string().ip().optional().allow('').messages({
        'string.base': 'ip_address must be a string',
        'string.ip': 'ip_address must be a valid IP address',
    }),
    mac_address: Joi.string().optional().allow('').messages({
        'string.base': 'mac_address must be a string',
    }),
    serial_number: Joi.string().optional().allow('').messages({
        'string.base': 'serial_number must be a string',
    }),
    status: Joi.string().valid('ACTIVE', 'INACTIVE', 'MAINTENANCE', 'ASSIGNED', 'UNASSIGNED').optional().messages({
        'string.base': 'status must be a string',
        'any.only': 'status must be one of: ACTIVE, INACTIVE, MAINTENANCE, ASSIGNED, UNASSIGNED',
    }),
    api_key: Joi.string().optional().allow('').messages({
        'string.base': 'api_key must be a string',
    }),
    configuration: Joi.object().optional().messages({
        'object.base': 'configuration must be an object',
    }),
    is_active: Joi.boolean().optional().messages({
        'boolean.base': 'is_active must be a boolean',
    }),
    devices: Joi.array()
        .items(
            Joi.object({
                id: uuidSchema.optional().messages({
                    'string.guid': 'terminal_device id must be a valid UUID',
                }),
                device_id: uuidSchema.required().messages({
                    'any.required': 'device_id is required',
                }),
                device_type_id: uuidSchema.required().messages({
                    'any.required': 'device_type_id is required',
                }),
                is_primary: Joi.boolean().default(false).messages({
                    'boolean.base': 'is_primary must be a boolean',
                }),
                sort_order: Joi.number().integer().min(0).default(0).messages({
                    'number.base': 'sort_order must be a number',
                    'number.integer': 'sort_order must be an integer',
                    'number.min': 'sort_order must be at least 0',
                }),
                is_active: Joi.boolean().default(true).messages({
                    'boolean.base': 'is_active must be a boolean',
                }),
                _delete: Joi.boolean().default(false).messages({
                    'boolean.base': '_delete must be a boolean',
                }),
            })
        )
        .optional()
        .messages({
            'array.base': 'devices must be an array',
        }),
})
    .min(1)
    .messages({
        'object.min': 'at least one field must be provided for update',
    })
    .options({ abortEarly: false });

export const heartbeatBodySchema = Joi.object({
    terminal_id: uuidSchema.required().messages({
        'any.required': 'terminal_id is required',
        'string.empty': 'terminal_id cannot be empty',
    }),
    status: Joi.string()
        .valid('ACTIVE', 'IDLE', 'BUSY', 'MAINTENANCE', 'OFFLINE')
        .optional()
        .messages({
            'string.base': 'status must be a string',
            'any.only': 'status must be one of: ACTIVE, IDLE, BUSY, MAINTENANCE, OFFLINE',
        }),
    ip_address: Joi.string().ip().optional().messages({
        'string.base': 'ip_address must be a string',
        'string.ip': 'ip_address must be a valid IP address',
    }),
    metadata: Joi.object().optional().messages({
        'object.base': 'metadata must be a valid JSON object',
    }),
}).options({ abortEarly: false });
