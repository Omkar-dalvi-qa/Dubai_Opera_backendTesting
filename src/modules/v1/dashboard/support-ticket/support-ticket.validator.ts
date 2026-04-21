import Joi from "joi";

export const createSupportTicketSchema = Joi.object({
    title: Joi.string().required().messages({
        'string.base': 'Title must be a string',
        'any.required': 'Title is required',
    }),
    description: Joi.string().required().messages({
        'string.base': 'Description must be a string',
        'any.required': 'Description is required',
    }),
    status: Joi.string().valid("OPEN", "CLOSED", "IN_PROGRESS", "RESOLVED", "ASSIGNED").optional().messages({
        'string.base': 'Status must be a string',
        'any.only': 'Status must be one of: OPEN, CLOSED, IN_PROGRESS, RESOLVED, ASSIGNED',
    }),
    priority: Joi.string().valid("LOW", "MEDIUM", "HIGH").optional().messages({
        'string.base': 'Priority must be a string',
        'any.only': 'Priority must be one of: LOW, MEDIUM, HIGH',
    }),
    type: Joi.string().required().messages({
        'string.base': 'Type must be a string',
        'any.required': 'Type is required',
    }),
    comments: Joi.alternatives()
        .try(
            Joi.string(),
            Joi.array().items(Joi.string())
        )
        .optional(),
}).unknown(true);

export const updateSupportTicketSchema = Joi.object({
    title: Joi.string().optional().messages({
        'string.base': 'Title must be a string',
    }),
    description: Joi.string().optional().messages({
        'string.base': 'Description must be a string',
    }),
    status: Joi.string().valid("OPEN", "CLOSED", "IN_PROGRESS", "RESOLVED", "ASSIGNED").optional().messages({
        'string.base': 'Status must be a string',
        'any.only': 'Status must be one of: OPEN, CLOSED, IN_PROGRESS, RESOLVED, ASSIGNED',
    }),
    priority: Joi.string().valid("LOW", "MEDIUM", "HIGH").optional().messages({
        'string.base': 'Priority must be a string',
        'any.only': 'Priority must be one of: LOW, MEDIUM, HIGH',
    }),
    type: Joi.string().optional().messages({
        'string.base': 'Type must be a string',
    }),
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
            'number.base': 'Support ticket ID must be a number',
            'number.integer': 'Support ticket ID must be an integer',
            'number.positive': 'Support ticket ID must be a positive number',
            'any.required': 'Support ticket ID is required',
        }),
});


export const getAllSupportTicketsQuerySchema = Joi.object({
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
        .valid('created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc')
        .default('created_at:desc')
        .messages({
            'string.base': 'Sort must be a string',
            'any.only': 'Sort must be one of: created_at, updated_at',
        }),
    is_active: Joi.string().optional(),
    created_at_min: Joi.date().optional(),
    created_at_max: Joi.date().optional(),
    status: Joi.string().optional(),
    priority: Joi.string().optional(),
    type: Joi.string().optional(),
});

export const assignTicketSchema = Joi.object({
    assigned_user_id: Joi.number().integer().positive().required().messages({
        'number.base': 'Assigned user ID must be a number',
        'number.integer': 'Assigned user ID must be an integer',
        'number.positive': 'Assigned user ID must be a positive number',
        'any.required': 'Assigned user ID is required',
    }),
}).unknown(true);