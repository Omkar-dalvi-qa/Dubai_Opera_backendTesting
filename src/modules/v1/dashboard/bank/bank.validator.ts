import Joi from 'joi';

export const getAllBanksQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
    search: Joi.string().allow('').default(''),
    is_all: Joi.string().default('false'),
    is_limited: Joi.string().default('false'),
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
        )
        .default('created_at:desc'),
    is_active: Joi.string().optional(),
    created_at_min: Joi.date().optional(),
    created_at_max: Joi.date().optional(),
});

export const getCardNetworksQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(50),
    search: Joi.string().allow('').default(''),
    is_all: Joi.string().default('false'),
    sort: Joi.string()
        .valid('name:asc', 'name:desc', 'created_at:asc', 'created_at:desc')
        .default('name:asc'),
}).options({ abortEarly: false });

export const bankIdParamsSchema = Joi.object({
    id: Joi.number().integer().required(),
});

export const binRangeSchema = Joi.object({
    id: Joi.number().integer().positive().optional(),
    name: Joi.string().min(1).max(255).required(),
    bin_start: Joi.string().pattern(/^[0-9]{4,8}$/).required(),
    bin_end: Joi.string().pattern(/^[0-9]{4,8}$/).required(),
});

export const createBankBodySchema = Joi.object({
    name: Joi.string().min(2).max(255).required(),
    code: Joi.string().min(2).max(50).required(),
    is_active: Joi.boolean().default(true),
    bin_ranges: Joi.array().items(binRangeSchema).default([]),
    card_network_ids: Joi.array().items(Joi.number().integer()).default([]),
    card_network_names: Joi.array().items(Joi.string().min(2).max(100)).default([]),
}).options({ abortEarly: false });

export const updateBankBodySchema = Joi.object({
    name: Joi.string().min(2).max(255).optional(),
    code: Joi.string().min(2).max(50).optional(),
    is_active: Joi.boolean().optional(),
    bin_ranges: Joi.array().items(binRangeSchema).optional(),
    card_network_ids: Joi.array().items(Joi.number().integer()).optional(),
    card_network_names: Joi.array().items(Joi.string().min(2).max(100)).optional(),
})
    .min(1)
    .options({ abortEarly: false });
