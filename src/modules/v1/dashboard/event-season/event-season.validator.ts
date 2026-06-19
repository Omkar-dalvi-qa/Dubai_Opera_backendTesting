import Joi from 'joi';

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
      'string.max': `Must not exceed ${max} characters`,
    });
  }

  return schema;
};

export const getAllEventSeasonQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().allow('').default(''),
  is_all: Joi.boolean().default(false),
  sort: Joi.string().default('sort_order:asc'),
  is_limited: Joi.boolean().default(false),
  is_active: Joi.boolean().optional(),
}).options({ abortEarly: false });

export const eventSeasonIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});

export const createEventSeasonBodySchema = Joi.object({
  name: Joi.string().min(1).max(128).required(),
  description: Joi.string().allow('', null).optional(),
  image_url: stringOrNull(500).optional(),
  sort_order: Joi.number().integer().min(0).optional(),
  is_active: Joi.boolean().default(true),
  is_current: Joi.boolean().default(false),
}).options({ abortEarly: false });

export const updateEventSeasonBodySchema = Joi.object({
  name: Joi.string().min(1).max(128).optional(),
  description: Joi.string().allow('', null).optional(),
  image_url: stringOrNull(500).optional(),
  sort_order: Joi.number().integer().min(0).optional(),
  is_active: Joi.boolean().optional(),
  is_current: Joi.boolean().optional(),
})
  .min(1)
  .options({ abortEarly: false });

export const deleteBulkEventSeasonQuerySchema = Joi.object({
  ids: Joi.string().required(),
});
