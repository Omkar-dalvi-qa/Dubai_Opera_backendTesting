import Joi from 'joi';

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
            'is_active:asc',
            'is_active:desc',
            'vendor:asc',
            'vendor:desc',
            'model_number:asc',
            'model_number:desc'
        )
        .default('created_at:desc')
        .messages({
            'string.base': 'sortBy must be a string',
            'any.only': 'sortBy must be one of: created_at, updated_at, name, code, is_active, vendor, model_number',
        }),
    is_active: Joi.string().optional(),
    device_type_id: Joi.number().integer().positive().optional(),
    supports_print: Joi.string().optional(),
    supports_scan: Joi.string().optional(),
    created_at_min: Joi.date().optional(),
    created_at_max: Joi.date().optional(),
});

export const deviceIdParamsSchema = Joi.object({
    id: Joi.number().integer().positive().required().messages({
        'number.base': 'id must be a number',
        'number.integer': 'id must be an integer',
        'number.positive': 'id must be positive',
        'any.required': 'id is required',
    }),
});

export const createDeviceBodySchema = Joi.object({
    name: Joi.string().min(2).max(255).optional().allow('').messages({
        'string.base': 'name must be a string',
        'string.min': 'name must be at least 2 characters long',
        'string.max': 'name must not exceed 255 characters',
    }),
    code: Joi.string().min(1).max(50).required().messages({
        'string.base': 'code must be a string',
        'string.min': 'code must be at least 1 character long',
        'string.max': 'code must not exceed 50 characters',
        'any.required': 'code is required',
        'string.empty': 'code cannot be empty',
    }),
    device_type_id: Joi.number().integer().positive().required().messages({
        'number.base': 'device_type_id must be a number',
        'number.integer': 'device_type_id must be an integer',
        'number.positive': 'device_type_id must be positive',
        'any.required': 'device_type_id is required',
    }),
    vendor: Joi.string().max(255).optional().allow('').messages({
        'string.base': 'vendor must be a string',
        'string.max': 'vendor must not exceed 255 characters',
    }),
    model_number: Joi.string().max(255).optional().allow('').messages({
        'string.base': 'model_number must be a string',
        'string.max': 'model_number must not exceed 255 characters',
    }),
    supports_print: Joi.boolean().default(false).messages({
        'boolean.base': 'supports_print must be a boolean',
    }),
    supports_scan: Joi.boolean().default(false).messages({
        'boolean.base': 'supports_scan must be a boolean',
    }),
    paper_width_mm: Joi.number().integer().min(1).optional().allow(null).messages({
        'number.base': 'paper_width_mm must be a number',
        'number.integer': 'paper_width_mm must be an integer',
        'number.min': 'paper_width_mm must be at least 1',
    }),
    dpi: Joi.number().integer().min(1).optional().allow(null).messages({
        'number.base': 'dpi must be a number',
        'number.integer': 'dpi must be an integer',
        'number.min': 'dpi must be at least 1',
    }),
    color_supported: Joi.boolean().optional().allow(null).messages({
        'boolean.base': 'color_supported must be a boolean',
    }),
    scan_mode: Joi.string().max(50).optional().allow('', null).messages({
        'string.base': 'scan_mode must be a string',
        'string.max': 'scan_mode must not exceed 50 characters',
    }),
    max_scan_dpi: Joi.number().integer().min(1).optional().allow(null).messages({
        'number.base': 'max_scan_dpi must be a number',
        'number.integer': 'max_scan_dpi must be an integer',
        'number.min': 'max_scan_dpi must be at least 1',
    }),
    scan_color: Joi.boolean().optional().allow(null).messages({
        'boolean.base': 'scan_color must be a boolean',
    }),
    config: Joi.object().optional().allow(null).messages({
        'object.base': 'config must be a valid JSON object',
    }),
    is_active: Joi.boolean().default(true).messages({
        'boolean.base': 'is_active must be a boolean',
    }),
}).options({ abortEarly: false });

export const updateDeviceBodySchema = Joi.object({
    name: Joi.string().min(2).max(255).optional().allow('').messages({
        'string.base': 'name must be a string',
        'string.min': 'name must be at least 2 characters long',
        'string.max': 'name must not exceed 255 characters',
    }),
    code: Joi.string().min(1).max(50).optional().messages({
        'string.base': 'code must be a string',
        'string.min': 'code must be at least 1 character long',
        'string.max': 'code must not exceed 50 characters',
    }),
    device_type_id: Joi.number().integer().positive().optional().messages({
        'number.base': 'device_type_id must be a number',
        'number.integer': 'device_type_id must be an integer',
        'number.positive': 'device_type_id must be positive',
    }),
    vendor: Joi.string().max(255).optional().allow('').messages({
        'string.base': 'vendor must be a string',
        'string.max': 'vendor must not exceed 255 characters',
    }),
    model_number: Joi.string().max(255).optional().allow('').messages({
        'string.base': 'model_number must be a string',
        'string.max': 'model_number must not exceed 255 characters',
    }),
    supports_print: Joi.boolean().optional().messages({
        'boolean.base': 'supports_print must be a boolean',
    }),
    supports_scan: Joi.boolean().optional().messages({
        'boolean.base': 'supports_scan must be a boolean',
    }),
    paper_width_mm: Joi.number().integer().min(1).optional().allow(null).messages({
        'number.base': 'paper_width_mm must be a number',
        'number.integer': 'paper_width_mm must be an integer',
        'number.min': 'paper_width_mm must be at least 1',
    }),
    dpi: Joi.number().integer().min(1).optional().allow(null).messages({
        'number.base': 'dpi must be a number',
        'number.integer': 'dpi must be an integer',
        'number.min': 'dpi must be at least 1',
    }),
    color_supported: Joi.boolean().optional().allow(null).messages({
        'boolean.base': 'color_supported must be a boolean',
    }),
    scan_mode: Joi.string().max(50).optional().allow('', null).messages({
        'string.base': 'scan_mode must be a string',
        'string.max': 'scan_mode must not exceed 50 characters',
    }),
    max_scan_dpi: Joi.number().integer().min(1).optional().allow(null).messages({
        'number.base': 'max_scan_dpi must be a number',
        'number.integer': 'max_scan_dpi must be an integer',
        'number.min': 'max_scan_dpi must be at least 1',
    }),
    scan_color: Joi.boolean().optional().allow(null).messages({
        'boolean.base': 'scan_color must be a boolean',
    }),
    config: Joi.object().optional().allow(null).messages({
        'object.base': 'config must be a valid JSON object',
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
