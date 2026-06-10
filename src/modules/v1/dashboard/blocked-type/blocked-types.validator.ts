import Joi from 'joi';

const stringOrNull = (label: string, max?: number) => {
  let schema = Joi.string()
    .allow(null, '')
    .custom(value => {
      if (value === '') return null;
      return value;
    });

  if (max) {
    schema = schema.max(max).messages({
      'string.max': `${label} must not exceed ${max} characters`,
    });
  }

  return schema;
};

export const getAllBlockedTypesQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().allow('').default(''),
  is_all: Joi.boolean().default(false),
  sortBy: Joi.string()
    .valid('id', 'name', 'code', 'created_at', 'updated_at')
    .default('created_at'),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
  sort: Joi.string().allow('').optional(),
  is_limited: Joi.boolean().default(false),
  is_active: Joi.boolean().allow(null, '').optional(),
}).options({ abortEarly: false });

export const blockedTypeIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});

export const deleteBulkBlockedTypeQuerySchema = Joi.object({
  ids: Joi.string().required(),
});

export const createBlockedTypeBodySchema = Joi.object({
  name: stringOrNull('Name', 255).min(1).max(255).required(),
  code: stringOrNull('Code', 64).optional(),
  description: stringOrNull('Description', 1000).optional(),
  is_active: Joi.boolean().default(true),
}).options({ abortEarly: false, stripUnknown: true });

export const updateBlockedTypeBodySchema = Joi.object({
  name: stringOrNull('Name', 255).min(1).max(255).optional(),
  code: stringOrNull('Code', 64).optional(),
  description: stringOrNull('Description', 1000).optional(),
  is_active: Joi.boolean().optional(),
})
  .min(1)
  .options({ abortEarly: false, stripUnknown: true });
