import Joi from "joi";

export const createSupportTicketSchema = Joi.object({
    title: Joi.string().required(),
    description: Joi.string().required(),
    status: Joi.string().valid("OPEN", "CLOSED", "IN_PROGRESS", "RESOLVED", "ASSIGNED").optional(),
    priority: Joi.string().valid("LOW", "MEDIUM", "HIGH").optional(),
    type: Joi.string().required(),
    comments: Joi.alternatives()
        .try(
            Joi.string(),
            Joi.array().items(Joi.string())
        )
        .optional(),
}).unknown(true);

export const updateSupportTicketSchema = Joi.object({
    title: Joi.string().optional(),
    description: Joi.string().optional(),
    status: Joi.string().valid("OPEN", "CLOSED", "IN_PROGRESS", "RESOLVED", "ASSIGNED").optional(),
    priority: Joi.string().valid("LOW", "MEDIUM", "HIGH").optional(),
    type: Joi.string().optional(),
    comments: Joi.alternatives()
        .try(
            Joi.string(),
            Joi.array().items(Joi.string())
        )
        .optional(),
}).unknown(true);

export const idParamsSchema = Joi.object({
    id: Joi.number().integer().positive()
        .required()
        .messages({
            'number.base': 'id must be a number',
            'number.integer': 'id must be an integer',
            'number.positive': 'id must be positive',
            'any.required': 'id is required',
        }),
});


export const getAllSupportTicketsQuerySchema = Joi.object({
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
        'string.base': 'is_all must be a string',
    }),
    sort: Joi.string()
        .valid('created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc')
        .default('created_at:desc')
        .messages({
            'string.base': 'sortBy must be a string',
            'any.only': 'sortBy must be one of: created_at, updated_at, username, email, first_name, last_name',
        }),
    is_active: Joi.string().optional(),
    created_at_min: Joi.date().optional(),
    created_at_max: Joi.date().optional(),
    status: Joi.string().optional(),
    priority: Joi.string().optional(),
    type: Joi.string().optional(),
})

export const assignTicketSchema = Joi.object({
    assigned_user_id: Joi.number().integer().positive().required().messages({
        'number.base': 'assigned_user_id must be a number',
        'number.integer': 'assigned_user_id must be an integer',
        'number.positive': 'assigned_user_id must be positive',
        'any.required': 'assigned_user_id is required',
    }),
}).unknown(true);