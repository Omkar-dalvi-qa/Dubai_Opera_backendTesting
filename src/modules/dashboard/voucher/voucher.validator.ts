import Joi from 'joi';

const decimalSchema = Joi.alternatives()
    .try(
        Joi.number().messages({
            'number.base': 'must be a number',
        }),
        Joi.string()
            .pattern(/^[-+]?\d+(\.\d+)?$/)
            .messages({
                'string.pattern.base': 'must be a valid decimal string',
            }),
    )
    .messages({
        'alternatives.match': 'must be a valid number or numeric string',
    });

const stringOrNull = (max?: number) => {
    let schema = Joi.string()
        .allow(null, '')
        .custom(value => {
            if (value === '') {
                return null;
            }
            return value;
        });

    if (max) {
        schema = schema.max(max).messages({
            'string.max': `must not exceed ${max} characters`,
        });
    }

    return schema;
};

export const voucherIdParamsSchema = Joi.object({
    id: Joi.alternatives()
        .try(
            Joi.number().integer().messages({
                'number.base': 'voucher id must be a number',
                'number.integer': 'voucher id must be an integer',
            }),
            Joi.string().valid('new')
        )
        .required()
        .messages({
            'any.required': 'voucher id is required',
            'string.empty': 'voucher id cannot be empty',
            'alternatives.match': 'voucher id must be a valid integer or "new"',
        }),
});

export const getAllVouchersQuerySchema = Joi.object({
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
    is_all: Joi.boolean().default(false).messages({
        'boolean.base': 'is_all must be a boolean',
    }),
    is_limited: Joi.boolean().default(false).messages({
        'boolean.base': 'is_limited must be a boolean',
    }),
    sort: Joi.string().default('created_at:desc').messages({
        'string.base': 'sort must be a string',
    }),
}).options({ abortEarly: false });

export const createVoucherBodySchema = Joi.object({
    code: Joi.string().min(3).max(255).required().messages({
        'string.base': 'code must be a string',
        'string.min': 'code must be at least 3 characters long',
        'string.max': 'code must not exceed 255 characters',
        'any.required': 'code is required',
        'string.empty': 'code cannot be empty',
    }),
    name: Joi.string().min(3).max(255).required().messages({
        'string.base': 'name must be a string',
        'string.min': 'name must be at least 3 characters long',
        'string.max': 'name must not exceed 255 characters',
        'any.required': 'name is required',
        'string.empty': 'name cannot be empty',
    }),
    description: stringOrNull(500).optional(),
    type: Joi.string()
        .valid(
            'FIXED_AMOUNT',
            'PERCENTAGE',
            'COMPLEMENTARY',
            'PROMOTIONAL',
            'CORPORATE',
            'BXGY',
            'SPONSORED',
            'GIFT_CARD',
            'DISCOUNT'
        )
        .required()
        .messages({
            'string.base': 'type must be a string',
            'any.required': 'type is required',
            'any.only': 'type must be a valid VoucherType',
        }),
    status: Joi.string()
        .valid('DRAFT', 'ACTIVE', 'INACTIVE', 'SUSPENDED', 'EXPIRED', 'REDEEMED')
        .default('DRAFT')
        .messages({
            'string.base': 'status must be a string',
            'any.only': 'status must be a valid VoucherStatus',
        }),
    is_sponsored: Joi.boolean().default(false).messages({
        'boolean.base': 'is_sponsored must be a boolean',
    }),
    valid_from: Joi.date().iso().required().messages({
        'date.base': 'valid_from must be a valid date',
        'any.required': 'valid_from is required',
    }),
    valid_until: Joi.date().iso().required().messages({
        'date.base': 'valid_until must be a valid date',
        'any.required': 'valid_until is required',
    }),
    time_start: Joi.date().iso().allow(null).optional().messages({
        'date.base': 'time_start must be a valid date',
    }),
    time_end: Joi.date().iso().allow(null).optional().messages({
        'date.base': 'time_end must be a valid date',
    }),
    value_type: Joi.string()
        .valid('FIXED_AMOUNT', 'PERCENTAGE', 'BXGY', 'COMPLEMENTARY')
        .required()
        .messages({
            'string.base': 'value_type must be a string',
            'any.required': 'value_type is required',
            'any.only': 'value_type must be a valid ValueType',
        }),
    applies_to: Joi.string()
        .valid('LOWEST_PRICED', 'HIGHEST_PRICED', 'SPECIFIC_TYPE')
        .allow(null)
        .optional()
        .messages({
            'string.base': 'applies_to must be a string',
            'any.only': 'applies_to must be a valid FreeTicketApplyTo',
        }),
    discount_amount: decimalSchema.allow(null).optional(),
    currency_id: Joi.string().uuid().allow(null).optional().messages({
        'string.guid': 'currency_id must be a valid UUID',
    }),
    min_transaction_amount: decimalSchema.allow(null).optional(),
    percent: decimalSchema.allow(null).optional(),
    max_discount_amount: decimalSchema.allow(null).optional(),
    free_ticket_quantity: Joi.number().integer().min(0).allow(null).optional().messages({
        'number.base': 'free_ticket_quantity must be a number',
        'number.integer': 'free_ticket_quantity must be an integer',
        'number.min': 'free_ticket_quantity must be at least 0',
    }),
    max_free_tickets_txn: Joi.number().integer().min(0).allow(null).optional().messages({
        'number.base': 'max_free_tickets_txn must be a number',
        'number.integer': 'max_free_tickets_txn must be an integer',
        'number.min': 'max_free_tickets_txn must be at least 0',
    }),
    free_ticket_type_id: Joi.string().uuid().allow(null).optional().messages({
        'string.guid': 'free_ticket_type_id must be a valid UUID',
    }),
    free_ticket_class_id: Joi.string().uuid().allow(null).optional().messages({
        'string.guid': 'free_ticket_class_id must be a valid UUID',
    }),
    buy_quantity: Joi.number().integer().min(0).allow(null).optional().messages({
        'number.base': 'buy_quantity must be a number',
        'number.integer': 'buy_quantity must be an integer',
        'number.min': 'buy_quantity must be at least 0',
    }),
    get_quantity: Joi.number().integer().min(0).allow(null).optional().messages({
        'number.base': 'get_quantity must be a number',
        'number.integer': 'get_quantity must be an integer',
        'number.min': 'get_quantity must be at least 0',
    }),
    max_free_tickets: Joi.number().integer().min(0).allow(null).optional().messages({
        'number.base': 'max_free_tickets must be a number',
        'number.integer': 'max_free_tickets must be an integer',
        'number.min': 'max_free_tickets must be at least 0',
    }),
    bogo_type: Joi.string()
        .valid('SAME_TYPE', 'SAME_CLASS', 'ANY', 'SPECIFIC')
        .allow(null)
        .optional()
        .messages({
            'string.base': 'bogo_type must be a string',
            'any.only': 'bogo_type must be a valid BogoType',
        }),
    custom_discount_percent: Joi.number().min(0).max(100).allow(null).optional().messages({
        'number.base': 'custom_discount_percent must be a number',
        'number.min': 'custom_discount_percent must be at least 0',
        'number.max': 'custom_discount_percent must not exceed 100',
    }),
}).options({ abortEarly: false });

export const updateVoucherBodySchema = Joi.object({
    code: Joi.string().min(3).max(255).optional().messages({
        'string.base': 'code must be a string',
        'string.min': 'code must be at least 3 characters long',
        'string.max': 'code must not exceed 255 characters',
    }),
    name: Joi.string().min(3).max(255).optional().messages({
        'string.base': 'name must be a string',
        'string.min': 'name must be at least 3 characters long',
        'string.max': 'name must not exceed 255 characters',
    }),
    description: stringOrNull(500).optional(),
    type: Joi.string()
        .valid(
            'FIXED_AMOUNT',
            'PERCENTAGE',
            'COMPLEMENTARY',
            'PROMOTIONAL',
            'CORPORATE',
            'BXGY',
            'SPONSORED',
            'GIFT_CARD',
            'DISCOUNT'
        )
        .optional()
        .messages({
            'string.base': 'type must be a string',
            'any.only': 'type must be a valid VoucherType',
        }),
    status: Joi.string()
        .valid('DRAFT', 'ACTIVE', 'INACTIVE', 'SUSPENDED', 'EXPIRED', 'REDEEMED')
        .optional()
        .messages({
            'string.base': 'status must be a string',
            'any.only': 'status must be a valid VoucherStatus',
        }),
    is_sponsored: Joi.boolean().optional().messages({
        'boolean.base': 'is_sponsored must be a boolean',
    }),
    valid_from: Joi.date().iso().optional().messages({
        'date.base': 'valid_from must be a valid date',
    }),
    valid_until: Joi.date().iso().optional().messages({
        'date.base': 'valid_until must be a valid date',
    }),
    time_start: Joi.date().iso().allow(null).optional().messages({
        'date.base': 'time_start must be a valid date',
    }),
    time_end: Joi.date().iso().allow(null).optional().messages({
        'date.base': 'time_end must be a valid date',
    }),
    value_type: Joi.string()
        .valid('FIXED_AMOUNT', 'PERCENTAGE', 'BXGY', 'COMPLEMENTARY')
        .optional()
        .messages({
            'string.base': 'value_type must be a string',
            'any.only': 'value_type must be a valid ValueType',
        }),
    applies_to: Joi.string()
        .valid('LOWEST_PRICED', 'HIGHEST_PRICED', 'SPECIFIC_TYPE')
        .allow(null)
        .optional()
        .messages({
            'string.base': 'applies_to must be a string',
            'any.only': 'applies_to must be a valid FreeTicketApplyTo',
        }),
    discount_amount: decimalSchema.allow(null).optional(),
    currency_id: Joi.string().uuid().allow(null).optional().messages({
        'string.guid': 'currency_id must be a valid UUID',
    }),
    min_transaction_amount: decimalSchema.allow(null).optional(),
    percent: decimalSchema.allow(null).optional(),
    max_discount_amount: decimalSchema.allow(null).optional(),
    free_ticket_quantity: Joi.number().integer().min(0).allow(null).optional().messages({
        'number.base': 'free_ticket_quantity must be a number',
        'number.integer': 'free_ticket_quantity must be an integer',
        'number.min': 'free_ticket_quantity must be at least 0',
    }),
    max_free_tickets_txn: Joi.number().integer().min(0).allow(null).optional().messages({
        'number.base': 'max_free_tickets_txn must be a number',
        'number.integer': 'max_free_tickets_txn must be an integer',
        'number.min': 'max_free_tickets_txn must be at least 0',
    }),
    free_ticket_type_id: Joi.string().uuid().allow(null).optional().messages({
        'string.guid': 'free_ticket_type_id must be a valid UUID',
    }),
    free_ticket_class_id: Joi.string().uuid().allow(null).optional().messages({
        'string.guid': 'free_ticket_class_id must be a valid UUID',
    }),
    buy_quantity: Joi.number().integer().min(0).allow(null).optional().messages({
        'number.base': 'buy_quantity must be a number',
        'number.integer': 'buy_quantity must be an integer',
        'number.min': 'buy_quantity must be at least 0',
    }),
    get_quantity: Joi.number().integer().min(0).allow(null).optional().messages({
        'number.base': 'get_quantity must be a number',
        'number.integer': 'get_quantity must be an integer',
        'number.min': 'get_quantity must be at least 0',
    }),
    max_free_tickets: Joi.number().integer().min(0).allow(null).optional().messages({
        'number.base': 'max_free_tickets must be a number',
        'number.integer': 'max_free_tickets must be an integer',
        'number.min': 'max_free_tickets must be at least 0',
    }),
    bogo_type: Joi.string()
        .valid('SAME_TYPE', 'SAME_CLASS', 'ANY', 'SPECIFIC')
        .allow(null)
        .optional()
        .messages({
            'string.base': 'bogo_type must be a string',
            'any.only': 'bogo_type must be a valid BogoType',
        }),
    custom_discount_percent: Joi.number().min(0).max(100).allow(null).optional().messages({
        'number.base': 'custom_discount_percent must be a number',
        'number.min': 'custom_discount_percent must be at least 0',
        'number.max': 'custom_discount_percent must not exceed 100',
    }),
}).min(1).messages({ 'object.min': 'at least one field must be provided for update', }).options({ abortEarly: false });


export const validateVoucherSchema = Joi.object({
    code: Joi.string().required(),
    amount: decimalSchema.allow(null),
    items: Joi.array().items(
        Joi.object({
            product_id: Joi.number().integer().required(),
            quantity: Joi.number().integer().min(1).required(),
            price: decimalSchema.required(),
        })
    ).optional(),
    channel_type_id: Joi.string().uuid().required(),
    date: Joi.date().iso().optional(),
});

export const redeemVoucherSchema = Joi.object({
    voucher_id: Joi.number().integer().required(),
    transaction_id: Joi.string().required(),
    customer_id: Joi.number().integer().allow(null),
    amount: decimalSchema.allow(null),
    quantity: Joi.number().integer().min(1).allow(null),
    channel_type_id: Joi.string().uuid().required(),
});

export const createBulkVoucherSchema = Joi.object({
    prefix: Joi.string().min(2).max(20).optional(),

    sets: Joi.array().items(
        Joi.object({
            count: Joi.number().integer().min(1).required(),
            config: createVoucherBodySchema
        })
    ).min(1).required()
});

export const updateBulkVoucherSchema = Joi.object({
    name: Joi.string().min(3).max(255).optional(),
    description: stringOrNull(500).optional(),
    status: Joi.string().valid(
        'DRAFT', 'ACTIVE', 'INACTIVE', 'SUSPENDED', 'EXPIRED', 'REDEEMED'
    ).optional(),
    type: Joi.string().valid(
        'FIXED_AMOUNT', 'PERCENTAGE', 'COMPLEMENTARY',
        'PROMOTIONAL', 'CORPORATE', 'BXGY', 'SPONSORED',
        'GIFT_CARD', 'DISCOUNT'
    ).optional(),
    is_sponsored: Joi.boolean().optional(),

    valid_from: Joi.date().iso().optional(),
    valid_until: Joi.date().iso().optional(),
    time_start: Joi.date().iso().allow(null).optional(),
    time_end: Joi.date().iso().allow(null).optional(),

    value_type: Joi.string()
        .valid('FIXED_AMOUNT', 'PERCENTAGE', 'BXGY', 'COMPLEMENTARY')
        .optional(),

    applies_to: Joi.string()
        .valid('LOWEST_PRICED', 'HIGHEST_PRICED', 'SPECIFIC_TYPE')
        .allow(null).optional(),

    discount_amount: decimalSchema.allow(null).optional(),
    min_transaction_amount: decimalSchema.allow(null).optional(),
    percent: decimalSchema.allow(null).optional(),
    max_discount_amount: decimalSchema.allow(null).optional(),

    free_ticket_quantity: Joi.number().integer().min(0).allow(null).optional(),
    max_free_tickets_txn: Joi.number().integer().min(0).allow(null).optional(),

    buy_quantity: Joi.number().integer().min(0).allow(null).optional(),
    get_quantity: Joi.number().integer().min(0).allow(null).optional(),
    max_free_tickets: Joi.number().integer().min(0).allow(null).optional(),

    bogo_type: Joi.string()
        .valid('SAME_TYPE', 'SAME_CLASS', 'ANY', 'SPECIFIC')
        .allow(null).optional(),

    custom_discount_percent: Joi.number().min(0).max(100).allow(null).optional(),
})
    .min(1);